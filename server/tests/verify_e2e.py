"""End-to-end verification script against FastAPI + MongoDB Atlas."""

import asyncio
import httpx
from bson import ObjectId
from app.database import close_mongo_connection, connect_to_mongo, get_db
from app.main import app


async def main():
    await connect_to_mongo()
    db = get_db()
    test_email = "e2e_test_user@innereye.com"

    # Clean up any leftover test user
    existing = await db.users.find_one({"email": test_email})
    if existing:
        await db.attendances.delete_many({"user": existing["_id"]})
        await db.leave_transactions.delete_many({"user": existing["_id"]})
        await db.users.delete_one({"_id": existing["_id"]})

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Health check
        r = await client.get("/api/v1/health")
        assert r.status_code == 200, f"Health failed: {r.text}"
        print("[PASS] GET /api/v1/health")

        # 2. Register new employee
        r = await client.post(
            "/api/v1/auth/register",
            json={
                "name": "E2E Test Employee",
                "email": test_email,
                "password": "TestPassword123",
                "department": "Engineering",
            },
        )
        assert r.status_code == 201, f"Register failed: {r.text}"
        reg_data = r.json()
        assert reg_data["user"]["employeeCode"].startswith("EMP-")
        assert reg_data["user"]["leaveBalance"] == 20.0
        emp_token = reg_data["token"]
        emp_id = reg_data["user"]["id"]
        print(f"[PASS] POST /api/v1/auth/register -> {reg_data['user']['employeeCode']}")

        emp_headers = {"Authorization": f"Bearer {emp_token}"}
        enrolled_face = [0.04] * 128
        matching_face = [0.045] * 128
        mismatched_face = [-0.25] * 128

        # 3a. Check-in before enrolling Face ID must fail with 400
        r = await client.post(
            "/api/v1/attendance/check-in",
            json={"notes": "No face yet", "faceDescriptor": matching_face},
            headers=emp_headers,
        )
        assert r.status_code == 400, f"Expected 400 before Face ID enrollment, got {r.status_code}"
        print("[PASS] Check-in blocked before Face ID enrollment (400)")

        # 3b. Enroll Face ID
        r = await client.post(
            "/api/v1/auth/enroll-face",
            json={"faceDescriptor": enrolled_face, "profilePhoto": "data:image/jpeg;base64,/9j/test"},
            headers=emp_headers,
        )
        assert r.status_code == 200, f"Enroll face failed: {r.text}"
        assert r.json()["user"]["faceEnrolled"] is True
        print("[PASS] POST /api/v1/auth/enroll-face -> faceEnrolled=True")

        # 3c. Check-in with mismatched face must fail with 403
        r = await client.post(
            "/api/v1/attendance/check-in",
            json={"notes": "Wrong face", "faceDescriptor": mismatched_face},
            headers=emp_headers,
        )
        assert r.status_code == 403, f"Expected 403 on face mismatch, got {r.status_code}"
        print("[PASS] Mismatched face rejected on check-in (403)")

        # 3d. Check-in with matching face succeeds
        r = await client.post(
            "/api/v1/attendance/check-in",
            json={"notes": "E2E check-in", "faceDescriptor": matching_face},
            headers=emp_headers,
        )
        assert r.status_code == 201, f"Check-in failed: {r.text}"
        assert r.json()["attendance"]["faceVerified"] is True
        att_id = r.json()["attendance"]["id"]
        print("[PASS] POST /api/v1/attendance/check-in (Face Verified)")

        # 4. Duplicate check-in must fail with 400
        r = await client.post(
            "/api/v1/attendance/check-in",
            json={"faceDescriptor": matching_face},
            headers=emp_headers,
        )
        assert r.status_code == 400, f"Expected 400 on duplicate check-in, got {r.status_code}"
        print("[PASS] Duplicate check-in rejected with 400")

        # 5. Check-out (worked < 4h -> Absent, 1.0 leave deducted -> leaveBalance 19.0)
        r = await client.post("/api/v1/attendance/check-out", json={}, headers=emp_headers)
        assert r.status_code == 200, f"Check-out failed: {r.text}"
        co_data = r.json()
        assert co_data["attendance"]["status"] == "Absent"
        assert co_data["attendance"]["leaveDeducted"] == 1.0
        assert co_data["user"]["leaveBalance"] == 19.0
        print("[PASS] POST /api/v1/attendance/check-out -> status=Absent, leaveDeducted=1.0, balance=19.0")

        # 6. Employee forbidden on HR route
        r = await client.get("/api/v1/hr/dashboard-stats", headers=emp_headers)
        assert r.status_code == 403, f"Expected 403 for employee on HR route, got {r.status_code}"
        print("[PASS] Employee blocked from /api/v1/hr/dashboard-stats with 403")

        # 7. Login as HR Admin
        r = await client.post(
            "/api/v1/auth/login",
            json={"email": "hr@innereye.com", "password": "Admin@123"},
        )
        assert r.status_code == 200, f"HR login failed: {r.text}"
        hr_headers = {"Authorization": f"Bearer {r.json()['token']}"}
        print("[PASS] POST /api/v1/auth/login (HR Admin)")

        # 8. HR dashboard stats
        r = await client.get("/api/v1/hr/dashboard-stats", headers=hr_headers)
        assert r.status_code == 200, f"HR stats failed: {r.text}"
        assert len(r.json()["trend"]) == 7
        print("[PASS] GET /api/v1/hr/dashboard-stats (7-day trend)")

        # 9. HR override attendance -> Present (reconciles leaveBalance back to 20.0)
        r = await client.patch(
            f"/api/v1/hr/attendance/{att_id}",
            json={"status": "Present", "workingHours": 8.5, "notes": "Approved by HR"},
            headers=hr_headers,
        )
        assert r.status_code == 200, f"HR override failed: {r.text}"
        assert r.json()["attendance"]["employee"]["leaveBalance"] == 20.0
        print("[PASS] PATCH /api/v1/hr/attendance/{id} -> leave balance reconciled back to 20.0")

    # Clean up test user so DB remains pristine
    await db.attendances.delete_many({"user": ObjectId(emp_id)})
    await db.leave_transactions.delete_many({"user": ObjectId(emp_id)})
    await db.users.delete_one({"_id": ObjectId(emp_id)})
    await close_mongo_connection()
    print("\nALL E2E CHECKS PASSED!")


if __name__ == "__main__":
    asyncio.run(main())
