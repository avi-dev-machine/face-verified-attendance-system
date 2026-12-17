"""Clean MongoDB Atlas and seed 1 HR Admin + 50 unique Employees (40 Night Shift, 10 Morning Shift),
zero face data, zero check-ins today, and mathematically balanced 10-day historical attendance."""

import asyncio
from datetime import datetime, timedelta, timezone
from pathlib import Path
from app.database import close_mongo_connection, connect_to_mongo
from app.security import hash_password
from app.utils.attendance_rules import clamp_leave_balance

INITIAL_LEAVE_POOL = 20.0

FIRST_NAMES = [
    "Aarav", "Sneha", "Rohan", "Ananya", "Kabir", "Meera", "Vivaan", "Diya", "Aditya", "Ishita",
    "Arjun", "Kavya", "Reyansh", "Nisha", "Siddharth", "Pooja", "Vikram", "Riya", "Karan", "Neha",
    "Dev", "Tanya", "Nikhil", "Shruti", "Pranav", "Aditi", "Rahul", "Swati", "Harsh", "Simran",
    "Manish", "Kriti", "Gaurav", "Pallavi", "Yash", "Sanya", "Varun", "Megha", "Akash", "Bhavna",
    "Saurabh", "Aarti", "Deepak", "Radhika", "Tarun", "Sakshi", "Kunal", "Divya", "Mohit", "Nandini",
]

LAST_NAMES = [
    "Mehta", "Roy", "Verma", "Iyer", "Nair", "Kulkarni", "Sharma", "Patel", "Gupta", "Bose",
    "Reddy", "Joshi", "Kapoor", "Menon", "Sinha", "Desai", "Bhat", "Chatterjee", "Rao", "Malhotra",
    "Banerjee", "Saxena", "Chauhan", "Das", "Ghosh", "Bansal", "Trivedi", "Kamble", "Tiwari", "Jain",
    "Mishra", "Pillai", "Shetty", "Chopra", "Khanna", "Agarwal", "Sengupta", "Kaur", "Bajaj", "Dutta",
    "Pandey", "Vyas", "Bhattacharya", "Seth", "Awasthi", "Mittal", "Arora", "Srivastava", "Hegde", "Kohli",
]

DEPARTMENTS = [
    "Engineering",
    "Operations",
    "Product",
    "Design",
    "Finance",
    "Security",
    "Support",
]

# Balanced realistic historical patterns (status, offset_minutes_from_shift_start, hours, deduction, note)
PATTERNS = [
    ("Present", -5, 8.75, 0.0, ""),
    ("Present", 4, 8.5, 0.0, ""),
    ("Present", -2, 9.0, 0.0, ""),
    ("Late", 27, 8.25, 0.0, "Transit delay"),
    ("Present", 2, 8.5, 0.0, ""),
    ("Half-Day", 8, 5.5, 0.5, "Medical appointment"),
    ("Present", -8, 8.75, 0.0, ""),
    ("Present", 6, 8.25, 0.0, ""),
    ("Absent", 45, 2.5, 1.0, "Personal emergency"),
    ("Present", -3, 8.5, 0.0, ""),
    ("Present", 5, 8.75, 0.0, ""),
    ("Late", 22, 8.0, 0.0, "Traffic delay"),
]


async def seed():
    db = await connect_to_mongo()
    try:
        print("Wiping existing collections (users, attendances, leave_transactions)...")
        await db.leave_transactions.delete_many({})
        await db.attendances.delete_many({})
        await db.users.delete_many({})

        now_utc = datetime.now(timezone.utc)

        # 1. Insert HR Admin
        hr_doc = {
            "name": "Priya Sharma",
            "email": "hr@innereye.com",
            "password": hash_password("Admin@123"),
            "role": "hr",
            "employeeCode": "HR-0001",
            "department": "Human Resources",
            "leaveBalance": 24.0,
            "shiftStart": "09:00",
            "shiftEnd": "18:00",
            "shiftType": "Morning",
            "faceEnrolled": False,
            "createdAt": now_utc,
            "updatedAt": now_utc,
        }
        await db.users.insert_one(hr_doc)

        # 2. Build 50 unique Employees (40 Night Shift: EMP-1001..1040, 10 Morning Shift: EMP-1041..1050)
        employee_docs = []
        cred_rows = []
        for idx in range(50):
            num = 1001 + idx
            code = f"EMP-{num}"
            email = f"emp{idx + 1:02d}@innereye.com"
            raw_pass = f"EmpPass#{num}"
            full_name = f"{FIRST_NAMES[idx]} {LAST_NAMES[idx]}"
            dept = DEPARTMENTS[idx % len(DEPARTMENTS)]
            is_night = idx < 40
            shift_start = "21:00" if is_night else "09:00"
            shift_end = "06:00" if is_night else "18:00"
            shift_type = "Night" if is_night else "Morning"

            employee_docs.append(
                {
                    "name": full_name,
                    "email": email,
                    "password": hash_password(raw_pass),
                    "role": "employee",
                    "employeeCode": code,
                    "department": dept,
                    "leaveBalance": INITIAL_LEAVE_POOL,
                    "shiftStart": shift_start,
                    "shiftEnd": shift_end,
                    "shiftType": shift_type,
                    "faceEnrolled": False,
                    "createdAt": now_utc,
                    "updatedAt": now_utc,
                }
            )
            cred_rows.append(
                (code, full_name, email, raw_pass, dept, f"{shift_type} ({shift_start}-{shift_end})")
            )

        insert_res = await db.users.insert_many(employee_docs)
        for doc, oid in zip(employee_docs, insert_res.inserted_ids):
            doc["_id"] = oid

        # 3. Seed past 14 calendar days (weekdays only, ZERO records for today)
        today_local = datetime.now()
        att_bulk = []
        tx_bulk = []
        balance_updates = []

        for emp_idx, emp in enumerate(employee_docs):
            balance = INITIAL_LEAVE_POOL
            base_hour = 21 if emp["shiftType"] == "Night" else 9

            for day_offset in range(14, 0, -1):
                day_dt = today_local - timedelta(days=day_offset)
                if day_dt.weekday() >= 5:
                    continue

                pattern = PATTERNS[(day_offset + emp_idx * 5) % len(PATTERNS)]
                status, offset_min, hours, deduction, note = pattern

                shift_anchor = day_dt.replace(
                    hour=base_hour, minute=0, second=0, microsecond=0
                )
                check_in_local = shift_anchor + timedelta(minutes=offset_min)
                check_in_utc = check_in_local.astimezone(timezone.utc)
                check_out_utc = check_in_utc + timedelta(hours=hours)
                date_str = day_dt.strftime("%Y-%m-%d")

                att_bulk.append(
                    {
                        "user": emp["_id"],
                        "date": date_str,
                        "checkInTime": check_in_utc,
                        "checkOutTime": check_out_utc,
                        "workingHours": hours,
                        "status": status,
                        "leaveDeducted": deduction,
                        "faceVerified": False,
                        "notes": note,
                        "createdAt": check_in_utc,
                        "updatedAt": check_out_utc,
                    }
                )

                if deduction > 0:
                    balance = clamp_leave_balance(balance, -deduction)
                    reason = (
                        f"Half-Day deduction ({hours} hrs worked)"
                        if status == "Half-Day"
                        else f"Absent deduction ({hours} hrs worked)"
                    )
                    tx_bulk.append(
                        {
                            "user": emp["_id"],
                            "attendance": None,
                            "date": date_str,
                            "days": -deduction,
                            "reason": reason,
                            "createdAt": check_out_utc,
                            "updatedAt": check_out_utc,
                        }
                    )

            balance_updates.append((emp["_id"], balance))

        if att_bulk:
            await db.attendances.insert_many(att_bulk)
        if tx_bulk:
            await db.leave_transactions.insert_many(tx_bulk)

        for emp_oid, bal in balance_updates:
            await db.users.update_one(
                {"_id": emp_oid}, {"$set": {"leaveBalance": bal}}
            )

        # 4. Write complete test_cred.txt at workspace root
        root_dir = Path(__file__).resolve().parent.parent.parent
        cred_lines = [
            "========================================================================================",
            "ATTENDANCEFLOW — CLEAN DATABASE CREDENTIALS (1 HR ADMIN + 50 UNIQUE EMPLOYEES)",
            "========================================================================================",
            "",
            "FRONTEND URL: http://localhost:5173",
            "BACKEND API:  http://localhost:5000/api/v1",
            "SWAGGER DOCS: http://localhost:5000/docs",
            "",
            "STATUS: Clean DB — 0 employees checked in today, 0 face data enrolled.",
            "SHIFTS: 40 Night Shift (21:00-06:00) | 10 Morning Shift (09:00-18:00)",
            "",
            "----------------------------------------------------------------------------------------",
            "1. HR ADMIN PORTAL (HIDDEN ROUTE: /admin)",
            "----------------------------------------------------------------------------------------",
            "Login Route:     http://localhost:5173/admin",
            "Dashboard Route: http://localhost:5173/admin/dashboard",
            "Email:           hr@innereye.com",
            "Password:        Admin@123",
            "Code:            HR-0001 (Priya Sharma)",
            "",
            "----------------------------------------------------------------------------------------",
            "2. EMPLOYEE PORTAL (/login, /register -> /dashboard)",
            "----------------------------------------------------------------------------------------",
            f"{'CODE':<10} {'NAME':<22} {'EMAIL':<24} {'PASSWORD':<15} {'DEPT':<13} {'SHIFT'}",
            "-" * 96,
        ]
        for code, name, email, pw, dept, shift in cred_rows:
            cred_lines.append(
                f"{code:<10} {name:<22} {email:<24} {pw:<15} {dept:<13} {shift}"
            )
        cred_lines.append("=" * 96)

        (root_dir / "test_cred.txt").write_text("\n".join(cred_lines) + "\n", encoding="utf-8")

        print(
            f"Clean seed complete! Users: 51 (1 HR + 50 Employees: 40 Night / 10 Morning), "
            f"Historical attendance: {len(att_bulk)}, Today check-ins: 0, Face data: 0, "
            f"Leave transactions: {len(tx_bulk)}"
        )
        print(f"Updated {root_dir / 'test_cred.txt'} with all 50 unique employee credentials.")
    finally:
        await close_mongo_connection()


if __name__ == "__main__":
    asyncio.run(seed())
