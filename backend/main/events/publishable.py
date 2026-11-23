"""Draft steps for tests that publish, holding the six values a first publish requires."""
from datetime import timedelta

from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime


def publishable_steps(with_address=True, **step1):
    if "start_date" not in step1 and "date" not in step1:
        step1["start_date"] = f"{timezone.localdate() + timedelta(days=7)}T18:00"
    start = parse_datetime(str(step1.get("start_date") or ""))
    start_day = start.date() if start else parse_date(str(step1["date"]))
    steps = {
        "step1": {
            "name": "Publishable Event",
            "guest_count": 50,
            "end_date": (start_day + timedelta(days=1)).isoformat(),
            "end_time": "23:00",
            "description": "An event used by a test.",
            "region": "Gauteng",
            **step1,
        }
    }
    if with_address:
        steps["step4"] = {"location": {"address": "1 Test Road, Sandton, Gauteng", "lat": -26.1, "lon": 28.05}}
    return steps
