"""Pure, testable business logic rules for attendance & leave deductions."""

from datetime import datetime, timezone
from typing import Tuple

GRACE_PERIOD_MINUTES = 15
FULL_DAY_HOURS = 8.0
HALF_DAY_HOURS = 4.0


def get_today_date_str(now: datetime | None = None) -> str:
    """Return local server date string in YYYY-MM-DD format."""
    dt = now or datetime.now()
    return dt.strftime("%Y-%m-%d")


def is_check_in_late(
    check_in_time: datetime, shift_start: str = "09:00", grace_minutes: int = GRACE_PERIOD_MINUTES
) -> bool:
    """
    Shift start is e.g. '09:00'. Grace period is 15 minutes ('09:15').
    Checking in strictly after shift_start + grace_minutes marks initial status as 'Late'.
    """
    try:
        hour_str, minute_str = shift_start.split(":")
        shift_hour = int(hour_str)
        shift_minute = int(minute_str)
    except Exception:
        shift_hour, shift_minute = 9, 0

    local_dt = check_in_time.astimezone() if check_in_time.tzinfo else check_in_time
    check_in_total_minutes = local_dt.hour * 60 + local_dt.minute + (local_dt.second / 60.0)
    threshold_minutes = shift_hour * 60 + shift_minute + grace_minutes
    return check_in_total_minutes > threshold_minutes


def determine_initial_status(check_in_time: datetime, shift_start: str = "09:00") -> str:
    return "Late" if is_check_in_late(check_in_time, shift_start) else "Present"


def calculate_working_hours(check_in_time: datetime, check_out_time: datetime) -> float:
    """Calculate net working hours rounded to 2 decimal places."""
    t1 = check_in_time.replace(tzinfo=timezone.utc) if check_in_time.tzinfo is None else check_in_time
    t2 = check_out_time.replace(tzinfo=timezone.utc) if check_out_time.tzinfo is None else check_out_time
    diff_seconds = max(0.0, (t2 - t1).total_seconds())
    return round(diff_seconds / 3600.0, 2)


def evaluate_checkout(
    check_in_time: datetime,
    check_out_time: datetime,
    initial_status: str = "Present",
    shift_start: str = "09:00",
) -> Tuple[float, str, float, str]:
    """
    Evaluate working hours, final status, leave deduction, and deduction reason.
    Rules:
      - workingHours >= 8: Status = 'Present' (or 'Late' if checked in late), leaveDeducted = 0
      - 4 <= workingHours < 8: Status = 'Half-Day', leaveDeducted = 0.5
      - workingHours < 4: Status = 'Absent', leaveDeducted = 1.0
    """
    working_hours = calculate_working_hours(check_in_time, check_out_time)
    was_late = initial_status == "Late" or is_check_in_late(check_in_time, shift_start)

    if working_hours >= FULL_DAY_HOURS:
        status = "Late" if was_late else "Present"
        leave_deducted = 0.0
        reason = ""
    elif working_hours >= HALF_DAY_HOURS:
        status = "Half-Day"
        leave_deducted = 0.5
        reason = f"Half-Day deduction ({working_hours} hrs worked)"
    else:
        status = "Absent"
        leave_deducted = 1.0
        reason = f"Absent deduction ({working_hours} hrs worked)"

    return working_hours, status, leave_deducted, reason


def default_deduction_for_status(status: str) -> float:
    """Map an attendance status to its standard leave deduction."""
    mapping = {
        "Present": 0.0,
        "Late": 0.0,
        "Half-Day": 0.5,
        "Absent": 1.0,
        "On Leave": 1.0,
    }
    return mapping.get(status, 0.0)


def clamp_leave_balance(current_balance: float, delta: float) -> float:
    """Apply delta to leave balance, clamped at 0 minimum."""
    return round(max(0.0, float(current_balance) + float(delta)), 2)
