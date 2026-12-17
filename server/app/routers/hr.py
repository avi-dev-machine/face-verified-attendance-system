from datetime import datetime, timedelta, timezone
from typing import Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.database import get_db
from app.schemas import (
    HROverrideAttendanceRequest,
    LeaveAdjustRequest,
    serialize_attendance,
    serialize_leave_transaction,
    serialize_user,
)
from app.security import require_roles
from app.utils.attendance_rules import (
    clamp_leave_balance,
    default_deduction_for_status,
    get_today_date_str,
)

router = APIRouter(
    prefix="/api/v1/hr",
    tags=["HR Management"],
    dependencies=[Depends(require_roles("hr"))],
)


@router.get("/dashboard-stats")
async def get_dashboard_stats():
    db = get_db()
    today_str = get_today_date_str()

    employee_docs = await db.users.find(
        {"role": "employee"},
        {
            "_id": 1,
            "department": 1,
            "leaveBalance": 1,
            "shiftStart": 1,
            "shiftType": 1,
            "faceEnrolled": 1,
        },
    ).to_list(length=2000)
    employee_ids = [u["_id"] for u in employee_docs]
    emp_by_id = {u["_id"]: u for u in employee_docs}
    total_employees = len(employee_ids)

    night_shift_count = sum(
        1
        for u in employee_docs
        if (u.get("shiftType") == "Night")
        or (not u.get("shiftType") and int(u.get("shiftStart", "09:00").split(":")[0]) >= 18)
    )
    morning_shift_count = total_employees - night_shift_count
    face_enrolled_count = sum(1 for u in employee_docs if u.get("faceEnrolled"))
    avg_leave_balance = (
        round(
            sum(float(u.get("leaveBalance", 20.0)) for u in employee_docs)
            / total_employees,
            2,
        )
        if total_employees > 0
        else 0.0
    )

    today_records = await db.attendances.find(
        {"date": today_str, "user": {"$in": employee_ids}}
    ).to_list(length=2000)

    checked_in_today = len(today_records)
    present_today = sum(1 for r in today_records if r.get("status") == "Present")
    late_today = sum(1 for r in today_records if r.get("status") == "Late")
    half_day_today = sum(1 for r in today_records if r.get("status") == "Half-Day")
    explicit_absent = sum(1 for r in today_records if r.get("status") == "Absent")
    on_leave_today = sum(1 for r in today_records if r.get("status") == "On Leave")

    not_checked_in = max(0, total_employees - checked_in_today)
    absent_today = explicit_absent + not_checked_in

    # 7-day attendance trend + 14-day analytics
    today_dt = datetime.now()
    date_strings_7 = [
        (today_dt - timedelta(days=offset)).strftime("%Y-%m-%d")
        for offset in range(6, -1, -1)
    ]
    date_strings_14 = [
        (today_dt - timedelta(days=offset)).strftime("%Y-%m-%d")
        for offset in range(13, -1, -1)
    ]

    recent_records = await db.attendances.find(
        {"date": {"$in": date_strings_14}, "user": {"$in": employee_ids}}
    ).to_list(length=10000)

    grouped_7: dict[str, list] = {d: [] for d in date_strings_7}
    for rec in recent_records:
        d = rec.get("date")
        if d in grouped_7:
            grouped_7[d].append(rec)

    trend = []
    for d in date_strings_7:
        recs = grouped_7[d]
        present_cnt = sum(1 for r in recs if r.get("status") == "Present")
        late_cnt = sum(1 for r in recs if r.get("status") == "Late")
        half_cnt = sum(1 for r in recs if r.get("status") == "Half-Day")
        absent_cnt = sum(
            1 for r in recs if r.get("status") in ("Absent", "On Leave")
        ) + max(0, total_employees - len(recs))
        avg_hrs = (
            round(sum(float(r.get("workingHours", 0)) for r in recs) / len(recs), 2)
            if recs
            else 0.0
        )

        label = datetime.strptime(d, "%Y-%m-%d").strftime("%b %d")
        trend.append(
            {
                "date": d,
                "label": label,
                "Present": present_cnt,
                "Late": late_cnt,
                "HalfDay": half_cnt,
                "Absent": absent_cnt,
                "avgHours": avg_hrs,
            }
        )

    # Department breakdown (headcount, avg hours, avg leave balance)
    dept_map: dict[str, dict] = {}
    for u in employee_docs:
        dept = u.get("department", "General")
        if dept not in dept_map:
            dept_map[dept] = {
                "department": dept,
                "employees": 0,
                "leaveSum": 0.0,
                "hoursSum": 0.0,
                "hoursCount": 0,
            }
        dept_map[dept]["employees"] += 1
        dept_map[dept]["leaveSum"] += float(u.get("leaveBalance", 20.0))

    for rec in recent_records:
        u = emp_by_id.get(rec["user"])
        if not u:
            continue
        dept = u.get("department", "General")
        if dept in dept_map and float(rec.get("workingHours", 0)) > 0:
            dept_map[dept]["hoursSum"] += float(rec.get("workingHours", 0))
            dept_map[dept]["hoursCount"] += 1

    department_breakdown = []
    for dept, info in sorted(dept_map.items(), key=lambda item: -item[1]["employees"]):
        department_breakdown.append(
            {
                "department": dept,
                "employees": info["employees"],
                "avgLeaveBalance": round(info["leaveSum"] / info["employees"], 1),
                "avgHours": (
                    round(info["hoursSum"] / info["hoursCount"], 2)
                    if info["hoursCount"] > 0
                    else 0.0
                ),
            }
        )

    # 14-day status distribution
    status_counts = {"Present": 0, "Late": 0, "Half-Day": 0, "Absent": 0}
    for rec in recent_records:
        st = rec.get("status", "Present")
        if st in status_counts:
            status_counts[st] += 1
        elif st == "On Leave":
            status_counts["Absent"] += 1

    status_breakdown = [
        {"name": k, "value": v} for k, v in status_counts.items()
    ]

    overall_avg_hours = (
        round(
            sum(float(r.get("workingHours", 0)) for r in recent_records)
            / len(recent_records),
            2,
        )
        if recent_records
        else 0.0
    )

    return {
        "success": True,
        "date": today_str,
        "stats": {
            "totalEmployees": total_employees,
            "checkedInToday": checked_in_today,
            "presentToday": present_today,
            "lateToday": late_today,
            "halfDayToday": half_day_today,
            "absentToday": absent_today,
            "onLeaveToday": on_leave_today,
            "nightShiftCount": night_shift_count,
            "morningShiftCount": morning_shift_count,
            "faceEnrolledCount": face_enrolled_count,
            "avgLeaveBalance": avg_leave_balance,
            "avgWorkingHours": overall_avg_hours,
        },
        "trend": trend,
        "shiftBreakdown": [
            {"name": "Night Shift (21:00–06:00)", "shortName": "Night", "value": night_shift_count},
            {"name": "Morning Shift (09:00–18:00)", "shortName": "Morning", "value": morning_shift_count},
        ],
        "departmentBreakdown": department_breakdown,
        "statusBreakdown": status_breakdown,
    }


@router.get("/employees")
async def get_employees(
    search: Optional[str] = Query(default=None),
    department: Optional[str] = Query(default=None),
    shift: Optional[str] = Query(default=None),
    checkInStatus: Optional[str] = Query(default=None),
):
    db = get_db()
    today_str = get_today_date_str()

    query: dict = {}
    if department and department != "All":
        query["department"] = department
    if shift and shift in ("Night", "Morning"):
        query["shiftType"] = shift
    if search and search.strip():
        regex = {"$regex": search.strip(), "$options": "i"}
        query["$or"] = [
            {"name": regex},
            {"email": regex},
            {"employeeCode": regex},
            {"department": regex},
        ]

    users = await db.users.find(query, {"password": 0, "faceDescriptor": 0}).sort("employeeCode", 1).to_list(length=1000)
    today_records = await db.attendances.find({"date": today_str}).to_list(length=1000)
    today_map = {str(r["user"]): r for r in today_records}

    employees = []
    for u in users:
        serialized = serialize_user(u)
        rec = today_map.get(str(u["_id"]))
        is_checked_in = rec is not None

        if checkInStatus == "checked_in" and not is_checked_in:
            continue
        if checkInStatus == "not_checked_in" and is_checked_in:
            continue

        serialized["todayStatus"] = rec["status"] if rec else "Not Checked In"
        serialized["todayCheckIn"] = (
            rec["checkInTime"].isoformat() if rec and rec.get("checkInTime") else None
        )
        serialized["todayCheckOut"] = (
            rec["checkOutTime"].isoformat() if rec and rec.get("checkOutTime") else None
        )
        serialized["todayWorkingHours"] = (
            round(float(rec.get("workingHours", 0)), 2) if rec else 0.0
        )
        employees.append(serialized)

    all_depts = await db.users.distinct("department")
    departments = sorted(d for d in all_depts if d)

    return {
        "success": True,
        "employees": employees,
        "departments": departments,
    }


@router.get("/attendance")
async def get_org_attendance(
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    department: Optional[str] = Query(default=None),
    shift: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
):
    db = get_db()

    user_query: dict = {}
    if department and department != "All":
        user_query["department"] = department
    if shift and shift in ("Night", "Morning"):
        user_query["shiftType"] = shift
    if search and search.strip():
        regex = {"$regex": search.strip(), "$options": "i"}
        user_query["$or"] = [
            {"name": regex},
            {"email": regex},
            {"employeeCode": regex},
        ]

    matched_users = await db.users.find(user_query, {"password": 0}).to_list(length=1000)
    user_map = {u["_id"]: u for u in matched_users}

    att_query: dict = {}
    if date:
        att_query["date"] = date
    if status_filter and status_filter != "All":
        att_query["status"] = status_filter
    if user_query:
        att_query["user"] = {"$in": list(user_map.keys())}

    cursor = db.attendances.find(att_query).sort([("date", -1), ("checkInTime", -1)]).limit(300)
    records = []
    async for rec in cursor:
        u_doc = user_map.get(rec["user"])
        if u_doc is None:
            u_doc = await db.users.find_one({"_id": rec["user"]}, {"password": 0})
            if u_doc:
                user_map[rec["user"]] = u_doc
        records.append(serialize_attendance(rec, u_doc))

    return {
        "success": True,
        "records": records,
    }


@router.patch("/attendance/{attendance_id}")
async def override_attendance(
    attendance_id: str,
    payload: HROverrideAttendanceRequest,
    hr_user: dict = Depends(require_roles("hr")),
):
    if not ObjectId.is_valid(attendance_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid attendance ID"
        )

    db = get_db()
    record = await db.attendances.find_one({"_id": ObjectId(attendance_id)})
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found"
        )

    now_utc = datetime.now(timezone.utc)
    old_deduction = float(record.get("leaveDeducted", 0.0))

    new_status = payload.status if payload.status is not None else record["status"]
    new_working_hours = (
        round(float(payload.workingHours), 2)
        if payload.workingHours is not None
        else float(record.get("workingHours", 0.0))
    )
    new_notes = payload.notes.strip() if payload.notes is not None else record.get("notes", "")

    if payload.leaveDeducted is not None:
        new_deduction = round(float(payload.leaveDeducted), 2)
    elif payload.status is not None:
        new_deduction = default_deduction_for_status(new_status)
    else:
        new_deduction = old_deduction

    update_fields = {
        "status": new_status,
        "workingHours": new_working_hours,
        "leaveDeducted": new_deduction,
        "notes": new_notes,
        "updatedAt": now_utc,
    }
    await db.attendances.update_one({"_id": record["_id"]}, {"$set": update_fields})
    record.update(update_fields)

    # Reconcile leave balance if leaveDeducted changed
    delta_deduction = round(new_deduction - old_deduction, 2)
    employee = await db.users.find_one({"_id": record["user"]}, {"password": 0})

    if delta_deduction != 0 and employee is not None:
        balance_change = -delta_deduction
        new_balance = clamp_leave_balance(
            float(employee.get("leaveBalance", 20.0)), balance_change
        )
        await db.users.update_one(
            {"_id": employee["_id"]},
            {"$set": {"leaveBalance": new_balance, "updatedAt": now_utc}},
        )
        employee["leaveBalance"] = new_balance

        await db.leave_transactions.insert_one(
            {
                "user": employee["_id"],
                "attendance": record["_id"],
                "date": record["date"],
                "days": balance_change,
                "reason": f"HR override by {hr_user['name']}: status set to {new_status}",
                "createdAt": now_utc,
                "updatedAt": now_utc,
            }
        )

    return {
        "success": True,
        "message": "Attendance record updated successfully",
        "attendance": serialize_attendance(record, employee),
    }


@router.post("/employees/{employee_id}/leave-adjust")
async def adjust_employee_leave(
    employee_id: str,
    payload: LeaveAdjustRequest,
    hr_user: dict = Depends(require_roles("hr")),
):
    if not ObjectId.is_valid(employee_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid employee ID"
        )

    db = get_db()
    employee = await db.users.find_one({"_id": ObjectId(employee_id)}, {"password": 0})
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found"
        )

    now_utc = datetime.now(timezone.utc)
    today_str = get_today_date_str()
    new_balance = clamp_leave_balance(
        float(employee.get("leaveBalance", 20.0)), payload.days
    )

    await db.users.update_one(
        {"_id": employee["_id"]},
        {"$set": {"leaveBalance": new_balance, "updatedAt": now_utc}},
    )
    employee["leaveBalance"] = new_balance

    tx_doc = {
        "user": employee["_id"],
        "attendance": None,
        "date": today_str,
        "days": round(float(payload.days), 2),
        "reason": f"HR adjustment ({hr_user['name']}): {payload.reason.strip()}",
        "createdAt": now_utc,
        "updatedAt": now_utc,
    }
    tx_res = await db.leave_transactions.insert_one(tx_doc)
    tx_doc["_id"] = tx_res.inserted_id

    return {
        "success": True,
        "message": "Leave balance adjusted successfully",
        "employee": serialize_user(employee),
        "transaction": serialize_leave_transaction(tx_doc),
    }
