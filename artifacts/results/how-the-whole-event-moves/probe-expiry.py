"""What happens to a lapsed hold and an overdue request when no worker or command runs.

Runs on the database copy of loop/organizer at 0572660, each case inside a transaction that is rolled back.
"""
import datetime as dt

import django

django.setup()

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import EventDraft
from scheduling.models import AvailabilitySlot, BookingRequest, CheckoutSession, MarketplaceResource

assert str(settings.DATABASES["default"]["NAME"]).endswith("/moves/db.sqlite3")
API = "/api/scheduling"
organizer = get_user_model().objects.get(id=72)
DAY = timezone.now().date() + dt.timedelta(days=30)


def client(user):
    c = APIClient(raise_request_exception=False)
    c.force_authenticate(user=user)
    return c


def artist():
    ids = AvailabilitySlot.objects.filter(
        resource__resource_type="artist", resource__is_active=True, start_at__date=DAY, is_bookable=True
    ).values_list("resource_id", flat=True).distinct().order_by("resource_id")
    return MarketplaceResource.objects.get(id=ids[0])


def slot(res):
    return AvailabilitySlot.objects.filter(resource=res, start_at__date=DAY, is_bookable=True).order_by("start_at").first()


def request_for(res, draft):
    s = slot(res)
    a, b = s.start_at + dt.timedelta(hours=2), s.start_at + dt.timedelta(hours=4)
    r = client(organizer).post(
        f"{API}/requests/create/",
        {"resource_id": res.id, "start_at": a.isoformat(), "end_at": b.isoformat(), "attendee_count": 1, "event_draft_id": draft.id},
        format="json",
    )
    assert r.status_code in (200, 201), r.content[:200]
    return BookingRequest.objects.order_by("-id").first(), a, b


def new_draft():
    return EventDraft.objects.create(organizer=organizer, current_step="step3", data={"step1": {"name": "Expiry probe"}})


def search(a, b):
    return client(organizer).get(f"{API}/availability/search/", {"start_at": a.isoformat(), "end_at": b.isoformat(), "resource_type": "artist"})


def lapsed_hold():
    res = artist()
    draft = new_draft()
    req, a, b = request_for(res, draft)
    client(res.owner).post(f"{API}/requests/{req.id}/approve/")
    held = client(organizer).post(f"{API}/checkout-sessions/start/", {"event_draft_id": draft.id, "request_ids": [req.id]}, format="json")
    assert held.status_code == 201, held.content[:200]
    req.refresh_from_db()
    session = req.checkout_session
    past = timezone.now() - dt.timedelta(minutes=1)
    CheckoutSession.objects.filter(id=session.id).update(hold_expires_at=past)
    BookingRequest.objects.filter(id=req.id).update(draft_hold_expires_at=past)
    session.refresh_from_db()
    print(f"hold past its time, nobody has read yet: session {session.status}, slot {slot(res).capacity_reserved} of 1")
    r = search(a, b)
    session.refresh_from_db()
    print(f"after one availability search (HTTP {r.status_code}), no command run: session {session.status}, slot {slot(res).capacity_reserved} of 1")


def overdue(counter):
    res = artist()
    req, a, b = request_for(res, new_draft())
    if counter:
        client(res.owner).post(
            f"{API}/requests/{req.id}/counter/",
            {"counter_start_at": a.isoformat(), "counter_end_at": b.isoformat(), "counter_message": "probe"},
            format="json",
        )
    BookingRequest.objects.filter(id=req.id).update(expires_at=timezone.now() - dt.timedelta(hours=1))
    r = search(a, b)
    req.refresh_from_db()
    print(f"{'countered' if counter else 'pending'} request past its expiry, after a search (HTTP {r.status_code}), no worker: {req.status}")


for case in (lapsed_hold, lambda: overdue(False), lambda: overdue(True)):
    with transaction.atomic():
        case()
        transaction.set_rollback(True)
