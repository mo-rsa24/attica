"""Prepare or read the failed-hold case on a database copy.

setup: creates a wizard draft with one accepted 200-guest request whose hold is refused.
check: reports what publish left behind and tries the hold again.
The database name must end in /screen/db.sqlite3, so this never runs on the real database.
"""
import datetime as dt
import json
import os
import sys

import django

django.setup()

from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import RefreshToken

from events.models import EventDraft
from scheduling import services as sv
from scheduling.models import AvailabilitySlot, Booking, BookingRequest, MarketplaceResource

assert str(settings.DATABASES["default"]["NAME"]).endswith("/screen/db.sqlite3")
mode, path = sys.argv[1], sys.argv[2]
organizer = get_user_model().objects.get(id=72)

if mode == "setup":
    resource = MarketplaceResource.objects.get(id=2)
    slot = AvailabilitySlot.objects.filter(resource=resource, start_at__date=dt.date(2026, 11, 24), is_bookable=True).order_by("start_at").first()
    start, end = slot.start_at + dt.timedelta(hours=2), slot.start_at + dt.timedelta(hours=4)
    draft = EventDraft.objects.create(
        organizer=organizer,
        current_step="review",
        data={"steps": {"step1": {"name": "Failed hold check", "guest_count": 200}}},
    )
    request, _ = sv.create_request(organizer=organizer, event_draft=draft, resource=resource, start_at=start, end_at=end, attendee_count=200)
    sv.approve_request(reviewer=resource.owner, booking_request=request)
    try:
        sv.start_checkout_session(organizer=organizer, event_draft=draft, request_ids=[request.id])
        hold = "started"
    except Exception as exc:
        hold = f"{type(exc).__name__}: {str(exc)[:80]}"
    refresh = RefreshToken.for_user(organizer)
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w") as out:
        json.dump({"draft": draft.id, "request": request.id, "resource": resource.display_name, "hold": hold,
                   "tokens": {"access": str(refresh.access_token), "refresh": str(refresh)}}, out)
    print(json.dumps({"draft": draft.id, "request": request.id, "status": BookingRequest.objects.get(id=request.id).status, "hold": hold}))
else:
    state = json.load(open(path))
    request = BookingRequest.objects.get(id=state["request"])
    draft = EventDraft.objects.get(id=state["draft"])
    try:
        sv.start_checkout_session(organizer=organizer, event_draft=draft, request_ids=[request.id])
        retry = "started"
    except Exception as exc:
        retry = f"{type(exc).__name__}: {str(exc)[:80]}"
    print(json.dumps({
        "draft_status": draft.status,
        "request_status": request.status,
        "request_still_on_draft": request.event_draft_id is not None,
        "bookings_for_request": Booking.objects.filter(source_request=request).count(),
        "retry_hold": retry,
    }))
