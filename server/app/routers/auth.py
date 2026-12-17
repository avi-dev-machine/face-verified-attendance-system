from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError
from app.database import get_db
from app.schemas import (
    EnrollFaceRequest,
    LoginRequest,
    RegisterRequest,
    serialize_leave_transaction,
    serialize_user,
)
from app.utils.face_recognition import validate_descriptor
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


async def _generate_next_employee_code(db) -> str:
    """Generate sequential employeeCode like EMP-1001, EMP-1002, ..."""
    cursor = db.users.find(
        {"employeeCode": {"$regex": r"^EMP-\d+$"}},
        {"employeeCode": 1},
    )
    max_num = 1000
    async for doc in cursor:
        try:
            num = int(doc["employeeCode"].split("-")[1])
            if num > max_num:
                max_num = num
        except (IndexError, ValueError):
            continue
    return f"EMP-{max_num + 1}"


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest):
    db = get_db()
    email = payload.email.lower().strip()

    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists",
        )

    now = datetime.now(timezone.utc)
    employee_code = await _generate_next_employee_code(db)

    user_doc = {
        "name": payload.name.strip(),
        "email": email,
        "password": hash_password(payload.password),
        "role": "employee",
        "employeeCode": employee_code,
        "department": payload.department.strip() or "General",
        "leaveBalance": 20.0,
        "shiftStart": payload.shiftStart,
        "shiftEnd": payload.shiftEnd,
        "createdAt": now,
        "updatedAt": now,
    }

    try:
        result = await db.users.insert_one(user_doc)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email or employee code already exists",
        )

    user_doc["_id"] = result.inserted_id
    token = create_access_token(str(result.inserted_id), user_doc["role"])

    return {
        "success": True,
        "message": "Registration successful",
        "token": token,
        "user": serialize_user(user_doc),
    }


@router.post("/login")
async def login(payload: LoginRequest):
    db = get_db()
    email = payload.email.lower().strip()

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(str(user["_id"]), user.get("role", "employee"))

    return {
        "success": True,
        "message": "Login successful",
        "token": token,
        "user": serialize_user(user),
    }


@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    db = get_db()
    tx_cursor = (
        db.leave_transactions.find({"user": current_user["_id"]})
        .sort("createdAt", -1)
        .limit(10)
    )
    transactions = [serialize_leave_transaction(doc) async for doc in tx_cursor]

    return {
        "success": True,
        "user": serialize_user(current_user),
        "recentLeaveTransactions": transactions,
    }


@router.post("/enroll-face")
async def enroll_face(
    payload: EnrollFaceRequest,
    current_user: dict = Depends(get_current_user),
):
    if not validate_descriptor(payload.faceDescriptor):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid face descriptor. Please upload a clear front-facing photo.",
        )

    db = get_db()
    now_utc = datetime.now(timezone.utc)
    update_doc = {
        "faceDescriptor": [float(x) for x in payload.faceDescriptor],
        "faceEnrolled": True,
        "faceEnrolledAt": now_utc,
        "updatedAt": now_utc,
    }
    if payload.profilePhoto:
        update_doc["profilePhoto"] = payload.profilePhoto

    await db.users.update_one({"_id": current_user["_id"]}, {"$set": update_doc})
    updated_user = await db.users.find_one(
        {"_id": current_user["_id"]}, {"password": 0, "faceDescriptor": 0}
    )

    return {
        "success": True,
        "message": "Face ID enrolled successfully!",
        "user": serialize_user(updated_user),
    }
