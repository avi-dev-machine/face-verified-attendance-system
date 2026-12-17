from datetime import datetime, timedelta
from app.utils.attendance_rules import (
    calculate_working_hours,
    clamp_leave_balance,
    determine_initial_status,
    evaluate_checkout,
    is_check_in_late,
)


def test_late_threshold_within_grace_period():
    dt = datetime(2026, 5, 10, 9, 15, 0)
    assert is_check_in_late(dt, "09:00") is False
    assert determine_initial_status(dt, "09:00") == "Present"


def test_late_threshold_after_grace_period():
    dt = datetime(2026, 5, 10, 9, 16, 0)
    assert is_check_in_late(dt, "09:00") is True
    assert determine_initial_status(dt, "09:00") == "Late"


def test_working_hours_calculation():
    ci = datetime(2026, 5, 10, 9, 0, 0)
    co = datetime(2026, 5, 10, 17, 15, 0)
    assert calculate_working_hours(ci, co) == 8.25


def test_checkout_full_day_present():
    ci = datetime(2026, 5, 10, 9, 0, 0)
    co = ci + timedelta(hours=8, minutes=30)
    hours, status, deduction, reason = evaluate_checkout(ci, co, "Present", "09:00")
    assert hours == 8.5
    assert status == "Present"
    assert deduction == 0.0
    assert reason == ""


def test_checkout_full_day_late():
    ci = datetime(2026, 5, 10, 9, 30, 0)
    co = ci + timedelta(hours=8, minutes=15)
    hours, status, deduction, reason = evaluate_checkout(ci, co, "Late", "09:00")
    assert hours == 8.25
    assert status == "Late"
    assert deduction == 0.0


def test_checkout_half_day():
    ci = datetime(2026, 5, 10, 9, 0, 0)
    co = ci + timedelta(hours=5, minutes=30)
    hours, status, deduction, reason = evaluate_checkout(ci, co, "Present", "09:00")
    assert hours == 5.5
    assert status == "Half-Day"
    assert deduction == 0.5
    assert "Half-Day" in reason


def test_checkout_absent_under_four_hours():
    ci = datetime(2026, 5, 10, 9, 0, 0)
    co = ci + timedelta(hours=2, minutes=30)
    hours, status, deduction, reason = evaluate_checkout(ci, co, "Present", "09:00")
    assert hours == 2.5
    assert status == "Absent"
    assert deduction == 1.0
    assert "Absent" in reason


def test_clamp_leave_balance():
    assert clamp_leave_balance(20.0, -0.5) == 19.5
    assert clamp_leave_balance(0.5, -1.0) == 0.0
    assert clamp_leave_balance(10.0, 2.5) == 12.5


def test_face_descriptor_matching():
    from app.utils.face_recognition import validate_descriptor, verify_face_descriptor

    enrolled = [0.05] * 128
    near_match = [0.06] * 128  # Euclidean distance ~ 0.113
    mismatch = [0.25] * 128    # Euclidean distance ~ 2.26

    assert validate_descriptor(enrolled) is True
    assert validate_descriptor([0.1] * 10) is False

    is_match, dist, conf = verify_face_descriptor(enrolled, near_match)
    assert is_match is True
    assert dist < 0.55
    assert conf > 80.0

    is_match2, dist2, _ = verify_face_descriptor(enrolled, mismatch)
    assert is_match2 is False
    assert dist2 > 0.55

