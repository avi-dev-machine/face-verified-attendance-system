from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo.errors import DuplicateKeyError
from app.database import get_db
from app.schemas import CheckInRequest, CheckOutRequest, serialize_attendance, serialize_user
from app.security import get_current_user
from app.utils.attendance_rules import (
    clamp_leave_balance,
    determine_initial_status,
    evaluate_checkout,
    get_today_date_str,
)
from app.utils.face_recognition import validate_descriptor, verify_face_descriptor

router = APIRouter(prefix="/api/v1/attendance", tags=["Attendance"])


@router.post("/check-in", status_code=status.HTTP_201_CREATED)
async def check_in(
    payload: Optional[CheckInRequest] = None,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    now_utc = datetime.now(timezone.utc)
    today_str = get_today_date_str()

    existing = await db.attendances.find_one(
        {"user": current_user["_id"], "date": today_str}
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already checked in today",
        )

    # Fetch user's enrolled face descriptor for Face-ID verification
    user_face_doc = await db.users.find_one(
        {"_id": current_user["_id"]}, {"faceDescriptor": 1, "faceEnrolled": 1}
    )
    enrolled_descriptor = (user_face_doc or {}).get("faceDescriptor")
    if not enrolled_descriptor or not validate_descriptor(enrolled_descriptor):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Face ID not enrolled. Please upload your photo in your account first.",
        )

    if not payload or not payload.faceDescriptor or not validate_descriptor(payload.faceDescriptor):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Live camera face scan is required to check in.",
        )

    is_match, distance, confidence = verify_face_descriptor(
        enrolled_descriptor, payload.faceDescriptor
    )
    if not is_match:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Face verification failed (match score {confidence}%). Please face the camera in good lighting and try again.",
        )

    shift_start = current_user.get("shiftStart", "09:00")
    initial_status = determine_initial_status(now_utc, shift_start)

    attendance_doc = {
        "user": current_user["_id"],
        "date": today_str,
        "checkInTime": now_utc,
        "checkOutTime": None,
        "workingHours": 0.0,
        "status": initial_status,
        "leaveDeducted": 0.0,
        "faceVerified": True,
        "faceMatchDistance": distance,
        "faceConfidence": confidence,
        "notes": (payload.notes.strip() if payload and payload.notes else ""),
        "createdAt": now_utc,
        "updatedAt": now_utc,
    }

    try:
        result = await db.attendances.insert_one(attendance_doc)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already checked in today",
        )

    attendance_doc["_id"] = result.inserted_id
    return {
        "success": True,
        "message": f"Face verified ({confidence}% match) — Checked in ({initial_status})",
        "attendance": serialize_attendance(attendance_doc),
        "faceVerification": {
            "verified": True,
            "confidence": confidence,
            "distance": distance,
        },
    }


@router.post("/check-out")
async def check_out(
    payload: Optional[CheckOutRequest] = None,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    now_utc = datetime.now(timezone.utc)
    today_str = get_today_date_str()

    record = await db.attendances.find_one(
        {"user": current_user["_id"], "date": today_str}
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active check-in found for today. Please check in first.",
        )

    if record.get("checkOutTime") is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already checked out today",
        )

    shift_start = current_user.get("shiftStart", "09:00")
    working_hours, final_status, leave_deducted, reason = evaluate_checkout(
        check_in_time=record["checkInTime"],
        check_out_time=now_utc,
        initial_status=record.get("status", "Present"),
        shift_start=shift_start,
    )

    notes = record.get("notes", "")
    if payload and payload.notes is not None:
        notes = payload.notes.strip()

    update_fields = {
        "checkOutTime": now_utc,
        "workingHours": working_hours,
        "status": final_status,
        "leaveDeducted": leave_deducted,
        "notes": notes,
        "updatedAt": now_utc,
    }

    await db.attendances.update_one({"_id": record["_id"]}, {"$set": update_fields})
    record.update(update_fields)

    updated_leave_balance = float(current_user.get("leaveBalance", 20.0))
    if leave_deducted > 0:
        updated_leave_balance = clamp_leave_balance(
            updated_leave_balance, -leave_deducted
        )
        await db.users.update_one(
            {"_id": current_user["_id"]},
            {"$set": {"leaveBalance": updated_leave_balance, "updatedAt": now_utc}},
        )
        await db.leave_transactions.insert_one(
            {
                "user": current_user["_id"],
                "attendance": record["_id"],
                "date": today_str,
                "days": -leave_deducted,
                "reason": reason,
                "createdAt": now_utc,
                "updatedAt": now_utc,
            }
        )

    updated_user = await db.users.find_one(
        {"_id": current_user["_id"]}, {"password": 0}
    )

    return {
        "success": True,
        "message": f"Checked out successfully. Worked {working_hours} hrs ({final_status}).",
        "attendance": serialize_attendance(record),
        "user": serialize_user(updated_user) if updated_user else None,
    }


@router.get("/today")
async def get_today_attendance(current_user: dict = Depends(get_current_user)):
    db = get_db()
    today_str = get_today_date_str()
    record = await db.attendances.find_one(
        {"user": current_user["_id"], "date": today_str}
    )

    return {
        "success": True,
        "date": today_str,
        "attendance": serialize_attendance(record) if record else None,
    }


@router.get("/history")
async def get_attendance_history(
    month: Optional[str] = Query(
        default=None, pattern=r"^\d{4}-\d{2}$", description="Filter by YYYY-MM"
    ),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=31, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    base_query: dict = {"user": current_user["_id"]}
    if month:
        base_query["date"] = {"$regex": f"^{month}-"}

    # Summary totals across the month (or all time if month not provided)
    all_records = await db.attendances.find(base_query).to_list(length=500)
    summary = {
        "totalDays": len(all_records),
        "totalHours": round(sum(float(r.get("workingHours", 0)) for r in all_records), 2),
        "daysPresent": sum(1 for r in all_records if r.get("status") == "Present"),
        "daysLate": sum(1 for r in all_records if r.get("status") == "Late"),
        "halfDays": sum(1 for r in all_records if r.get("status") == "Half-Day"),
        "daysAbsent": sum(1 for r in all_records if r.get("status") == "Absent"),
        "onLeave": sum(1 for r in all_records if r.get("status") == "On Leave"),
        "totalLeavesDeducted": round(
            sum(float(r.get("leaveDeducted", 0)) for r in all_records), 2
        ),
    }

    query = dict(base_query)
    if status_filter and status_filter != "All":
        query["status"] = status_filter

    total = await db.attendances.count_documents(query)
    skip = (page - 1) * limit
    cursor = db.attendances.find(query).sort("date", -1).skip(skip).limit(limit)
    records = [serialize_attendance(doc) async for doc in cursor]

    return {
        "success": True,
        "records": records,
        "summary": summary,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit if total > 0 else 1,
        },
    }
