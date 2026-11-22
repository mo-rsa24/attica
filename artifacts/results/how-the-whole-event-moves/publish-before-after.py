"""Run the two stranded-publish cases through the real HTTP API on one version of the code.

Case 1 is request 39's case: 200 guests, accepted, hold refused, publish, hold again, publish again.
Case 2 is the same path for 1 guest with the hold skipped before the first publish.
The database name must end in /before-after/<version>/db.sqlite3, so this never runs on the real one.
Usage, from the exported backend/main folder: python publish-before-after.py <version> <out.json>
"""
import datetime as dt
import json
import sys

import django

django.setup()

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework.test import APIClient

from events.models import EventDraft
from scheduling.models import AvailabilitySlot, Booking, BookingRequest, MarketplaceResource

version, out = sys.argv[1], sys.argv[2]
assert str(settings.DATABASES["default"]["NAME"]).endswith(f"/before-after/{version}/db.sqlite3")
API = "/api/scheduling"
organizer = get_user_model().objects.get(id=72)
DAY = dt.date(2026, 11, 24)


def client(user):
    c = APIClient(raise_request_exception=False)
    c.force_authenticate(user=user)
    return c


def run(attendees, try_hold_first):
    resource = MarketplaceResource.objects.get(id=2)
    slot = AvailabilitySlot.objects.filter(resource=resource, start_at__date=DAY, is_bookable=True).order_by("start_at").first()
    start, end = slot.start_at + dt.timedelta(hours=2), slot.start_at + dt.timedelta(hours=4)
    draft = EventDraft.objects.create(organizer=organizer, current_step="review", data={"steps": {"step1": {"name": "Before and after", "guest_count": 200}}})
    org, owner = client(organizer), client(resource.owner)
    created = org.post(f"{API}/requests/create/", {"event_draft_id": draft.id, "resource_id": resource.id, "start_at": start.isoformat(), "end_at": end.isoformat(), "attendee_count": attendees}, format="json")
    request = BookingRequest.objects.get(id=created.json()["id"])
    accept = owner.post(f"{API}/requests/{request.id}/approve/", {}, format="json")
    hold_body = {"event_draft_id": draft.id, "request_ids": [request.id]}
    first_hold = org.post(f"{API}/checkout-sessions/start/", hold_body, format="json").status_code if try_hold_first else None
    first_publish = org.post(f"/api/events/event-drafts/{draft.id}/publish/", {}, format="json")
    request.refresh_from_db()
    after_first = {"status": request.status, "still_on_draft": request.event_draft_id is not None, "bookings": Booking.objects.filter(source_request=request).count()}
    retry_hold = org.post(f"{API}/checkout-sessions/start/", hold_body, format="json").status_code
    second_publish = org.post(f"/api/events/event-drafts/{draft.id}/publish/", {}, format="json")
    request.refresh_from_db()
    slot.refresh_from_db()
    return {
        "guests": attendees,
        "accept_http": accept.status_code,
        "first_hold_http": first_hold,
        "first_publish_http": first_publish.status_code,
        "skipped_at_first_publish": first_publish.json()["booking_publish_summary"]["skipped_request_ids"] == [request.id],
        "after_first_publish": after_first,
        "retry_hold_http": retry_hold,
        "second_publish_http": second_publish.status_code,
        "final_status": request.status,
        "final_bookings": Booking.objects.filter(source_request=request).count(),
        "slot_reserved": slot.capacity_reserved,
        "slot_total": slot.capacity_total,
    }


class Undo(Exception):
    pass


results = {}
for name, attendees, try_hold_first in (("request_39_case_200_guests_hold_refused", 200, True), ("one_guest_hold_skipped", 1, False)):
    try:
        with transaction.atomic():
            results[name] = run(attendees, try_hold_first)
            raise Undo
    except Undo:
        pass
json.dump(results, open(out, "w"), indent=1)
print(json.dumps(results))
