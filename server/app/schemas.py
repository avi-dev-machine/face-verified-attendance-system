from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field

RoleType = Literal["employee", "hr"]
AttendanceStatusType = Literal["Present", "Late", "Half-Day", "Absent", "On Leave"]


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    department: str = Field(default="General", min_length=1, max_length=80)
    shiftStart: str = Field(default="09:00", pattern=r"^\d{2}:\d{2}$")
    shiftEnd: str = Field(default="18:00", pattern=r"^\d{2}:\d{2}$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class EnrollFaceRequest(BaseModel):
    faceDescriptor: list[float] = Field(..., min_length=128, max_length=128)
    profilePhoto: Optional[str] = Field(default=None, max_length=2_000_000)


class CheckInRequest(BaseModel):
    notes: str = Field(default="", max_length=500)
    faceDescriptor: Optional[list[float]] = Field(default=None, min_length=128, max_length=128)


class CheckOutRequest(BaseModel):
    notes: Optional[str] = Field(default=None, max_length=500)


class HROverrideAttendanceRequest(BaseModel):
    status: Optional[AttendanceStatusType] = None
    workingHours: Optional[float] = Field(default=None, ge=0, le=24)
    leaveDeducted: Optional[float] = Field(default=None, ge=0, le=1)
    notes: Optional[str] = Field(default=None, max_length=500)


class LeaveAdjustRequest(BaseModel):
    days: float = Field(..., ne=0, ge=-30, le=30)
    reason: str = Field(..., min_length=2, max_length=300)


def _derive_shift_type(doc: dict) -> str:
    if doc.get("shiftType"):
        return doc["shiftType"]
    start = doc.get("shiftStart", "09:00")
    try:
        hour = int(start.split(":")[0])
        return "Night" if (hour >= 18 or hour < 5) else "Morning"
    except Exception:
        return "Morning"


def serialize_user(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "email": doc["email"],
        "role": doc.get("role", "employee"),
        "employeeCode": doc["employeeCode"],
        "department": doc.get("department", "General"),
        "leaveBalance": round(float(doc.get("leaveBalance", 20)), 2),
        "shiftStart": doc.get("shiftStart", "09:00"),
        "shiftEnd": doc.get("shiftEnd", "18:00"),
        "shiftType": _derive_shift_type(doc),
        "faceEnrolled": bool(doc.get("faceEnrolled", False)),
        "faceEnrolledAt": (
            doc["faceEnrolledAt"].isoformat()
            if isinstance(doc.get("faceEnrolledAt"), datetime)
            else doc.get("faceEnrolledAt")
        ),
        "profilePhoto": doc.get("profilePhoto", None),
        "createdAt": doc["createdAt"].isoformat() if isinstance(doc.get("createdAt"), datetime) else doc.get("createdAt"),
        "updatedAt": doc["updatedAt"].isoformat() if isinstance(doc.get("updatedAt"), datetime) else doc.get("updatedAt"),
    }


def serialize_attendance(doc: dict, user_doc: Optional[dict] = None) -> dict:
    result = {
        "id": str(doc["_id"]),
        "user": str(doc["user"]),
        "date": doc["date"],
        "checkInTime": doc["checkInTime"].isoformat() if isinstance(doc.get("checkInTime"), datetime) else doc.get("checkInTime"),
        "checkOutTime": doc["checkOutTime"].isoformat() if isinstance(doc.get("checkOutTime"), datetime) else doc.get("checkOutTime"),
        "workingHours": round(float(doc.get("workingHours", 0)), 2),
        "status": doc.get("status", "Present"),
        "leaveDeducted": round(float(doc.get("leaveDeducted", 0)), 2),
        "faceVerified": bool(doc.get("faceVerified", False)),
        "faceConfidence": doc.get("faceConfidence", None),
        "notes": doc.get("notes", ""),
        "createdAt": doc["createdAt"].isoformat() if isinstance(doc.get("createdAt"), datetime) else doc.get("createdAt"),
        "updatedAt": doc["updatedAt"].isoformat() if isinstance(doc.get("updatedAt"), datetime) else doc.get("updatedAt"),
    }
    if user_doc is not None:
        result["employee"] = {
            "id": str(user_doc["_id"]),
            "name": user_doc["name"],
            "email": user_doc["email"],
            "employeeCode": user_doc["employeeCode"],
            "department": user_doc.get("department", "General"),
            "leaveBalance": round(float(user_doc.get("leaveBalance", 20)), 2),
        }
    return result


def serialize_leave_transaction(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "user": str(doc["user"]),
        "attendance": str(doc["attendance"]) if doc.get("attendance") else None,
        "date": doc["date"],
        "days": round(float(doc["days"]), 2),
        "reason": doc["reason"],
        "createdAt": doc["createdAt"].isoformat() if isinstance(doc.get("createdAt"), datetime) else doc.get("createdAt"),
    }
