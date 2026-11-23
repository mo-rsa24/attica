"""Drive every state change of the event, booking request, hold, booking and ticket on a database copy.

Each scenario runs through the real HTTP endpoints inside a transaction that is rolled back, so one
scenario cannot affect the next. Line numbers are looked up from the source at run time.

Marks:
  working  the code ran, ended in the right state, and a screen calls it
  broken   the code ran and did the wrong thing
  missing  no code writes this state, or the code works and no screen or scheduled process calls it

Usage: DJANGO_SETTINGS_MODULE=loop_settings python prove-every-transition.py <out.json>
The database name must end in /moves/db.sqlite3, so this never runs on the real database.
"""
import datetime as dt
import json
import re
import sys
from pathlib import Path

import django

django.setup()

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import transaction
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from scheduling.models import (
    AvailabilitySlot,
    Booking,
    BookingRequest,
    CheckoutSession,
    MarketplaceResource,
    ResourcePolicy,
)
from tickets.models import Ticket

assert str(settings.DATABASES["default"]["NAME"]).endswith("/moves/db.sqlite3")

REPO = Path(__file__).resolve().parents[3]
BACKEND = REPO / "backend" / "main"
FRONTEND = REPO / "frontend" / "src"
API = "/api/scheduling"
User = get_user_model()
organizer = User.objects.get(id=72)
DAY = timezone.now().date() + dt.timedelta(days=30)
call_command(
    "materialize_availability_slots",
    start_date=DAY.isoformat(),
    end_date=(DAY + dt.timedelta(days=2)).isoformat(),
    verbosity=0,
)


def line(path, needle, nth=1):
    seen = 0
    for number, text in enumerate((BACKEND / path).read_text().splitlines(), 1):
        if needle in text:
            seen += 1
            if seen == nth:
                return f"{path}:{number}"
    raise SystemExit(f"not found in {path}: {needle}")


def screens(pattern):
    found = []
    for file in list(FRONTEND.rglob("*.jsx")) + list(FRONTEND.rglob("*.js")):
        if "/src/api/" in str(file):
            continue
        if re.search(pattern, file.read_text(errors="ignore")):
            found.append(str(file.relative_to(FRONTEND)))
    return sorted(found)


def client(user=None):
    c = APIClient(raise_request_exception=False)
    if user is not None:
        c.force_authenticate(user=user)
    return c


def post(user, path, data=None):
    return client(user).post(path, data or {}, format="json")


def resource(kind, index=0):
    ids = AvailabilitySlot.objects.filter(
        resource__resource_type=kind, resource__is_active=True, start_at__date=DAY, is_bookable=True
    ).values_list("resource_id", flat=True).distinct().order_by("resource_id")
    return MarketplaceResource.objects.get(id=list(ids)[index])


def slot_of(res, day=DAY):
    return AvailabilitySlot.objects.filter(resource=res, start_at__date=day, is_bookable=True).order_by("start_at").first()


def window(res, day=DAY):
    s = slot_of(res, day)
    return s.start_at + dt.timedelta(hours=2), s.start_at + dt.timedelta(hours=4)


def reserved(res, day=DAY):
    return slot_of(res, day).capacity_reserved


def new_draft():
    # Holds every field the publish rule requires, so a refusal in a scenario comes from the state under test.
    start = timezone.make_aware(dt.datetime.combine(DAY, dt.time(18)))
    step1 = {
        "name": "Transition proof",
        "guest_count": 200,
        "description": "A draft that drives the state changes.",
        "region": "Gauteng",
        "start_date": start.isoformat(),
        "end_date": (start + dt.timedelta(hours=4)).isoformat(),
    }
    return EventDraft.objects.create(
        organizer=organizer, current_step="step3", data={"step1": step1, "venue": "Transition proof venue"}
    )


def new_event(state="published"):
    source = Event.objects.get(id=37)
    source.pk = None
    source.id = None
    source.status = state
    source.is_draft = state == "draft"
    source.save()
    return source


def new_request(res, *, draft=None, event=None, attendees=1):
    a, b = window(res)
    body = {"resource_id": res.id, "start_at": a.isoformat(), "end_at": b.isoformat(), "attendee_count": attendees}
    body.update({"event_draft_id": draft.id} if draft else {"event_id": event.id})
    r = post(organizer, f"{API}/requests/create/", body)
    if r.status_code not in (200, 201):
        raise RuntimeError(f"create request returned {r.status_code}: {r.content[:160]}")
    return BookingRequest.objects.order_by("-id").first()


def approve(req):
    return post(req.resource.owner, f"{API}/requests/{req.id}/approve/")


def counter(req):
    a, b = window(req.resource)
    return post(
        req.resource.owner,
        f"{API}/requests/{req.id}/counter/",
        {"counter_start_at": a.isoformat(), "counter_end_at": b.isoformat(), "counter_message": "proof"},
    )


def hold(draft, req):
    return post(organizer, f"{API}/checkout-sessions/start/", {"event_draft_id": draft.id, "request_ids": [req.id]})


def publish(draft):
    return post(organizer, f"/api/events/event-drafts/{draft.id}/publish/")


def held_booking():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft)
    approve(req)
    hold(draft, req)
    publish(draft)
    req.refresh_from_db()
    return req.created_booking, res


rows = []


class Undo(Exception):
    pass


def prove(machine, frm, to, who, at, fn, screen=None, runner=False):
    mark, seen = "error", ""
    try:
        with transaction.atomic():
            mark, seen = fn()
            raise Undo
    except Undo:
        pass
    except Exception as exc:
        mark, seen = "error", f"{type(exc).__name__}: {str(exc)[:160]}"
    callers = screens(screen) if screen else []
    if mark == "working" and screen and not callers:
        mark, seen = "missing", f"{seen} No screen calls it."
    if mark == "working" and runner:
        mark, seen = "missing", f"{seen} Nothing runs this command on a schedule."
    rows.append(dict(machine=machine, change=f"{frm} → {to}", who=who, at=at, mark=mark, seen=seen, screens=callers))
    print(f"{mark:8} {machine:8} {frm} → {to} | {at} | {seen}")


def static(machine, frm, to, who, at, seen):
    rows.append(dict(machine=machine, change=f"{frm} → {to}", who=who, at=at, mark="missing", seen=seen, screens=[]))
    print(f"missing  {machine:8} {frm} → {to} | {at} | {seen}")


# ---------------------------------------------------------------- event
def event_wizard_publish():
    d = new_draft()
    r = publish(d)
    d.refresh_from_db()
    e = Event.objects.get(id=r.json()["published_event_id"])
    ok = r.status_code == 200 and d.status == "published" and e.status == "published" and not e.is_draft
    return ("working" if ok else "broken"), f"HTTP {r.status_code}, draft {d.status}, event {e.id} {e.status}."


def event_publish_twice():
    d = new_draft()
    first = publish(d).json()["published_event_id"]
    before = Event.objects.count()
    second = publish(d).json()["published_event_id"]
    ok = first == second and Event.objects.count() == before
    return ("working" if ok else "broken"), f"Second publish reused event: {first == second}, new events: {Event.objects.count() - before}."


def event_direct_publish():
    e = new_event("draft")
    start = timezone.now() + dt.timedelta(days=30)
    Event.objects.filter(id=e.id).update(date=start.date(), start_date=start, end_date=start.date())
    r = post(organizer, f"/api/events/events/{e.id}/publish/")
    e.refresh_from_db()
    return ("working" if e.status == "published" and not e.is_draft else "broken"), f"HTTP {r.status_code}, event {e.status}."


def event_back_to_draft():
    e = new_event()
    r = client(organizer).patch(f"/api/events/events/{e.id}/", {"status": "draft"}, format="json")
    e.refresh_from_db()
    return ("working" if e.status == "published" else "broken"), f"HTTP {r.status_code}, status stays {e.status}."


def event_flags_disagree():
    e = new_event()
    r = client(organizer).patch(f"/api/events/events/{e.id}/", {"is_draft": True}, format="json")
    e.refresh_from_db()
    wrong = e.status == "published" and e.is_draft
    return ("broken" if wrong else "working"), f"HTTP {r.status_code}, status {e.status} with is_draft {e.is_draft}."


def event_delete():
    e = new_event()
    Ticket.objects.create(event=e, buyer=organizer, quantity=2, payment_status="paid")
    res = resource("venue")
    req = new_request(res, event=e)
    approve(req)
    bookings = Booking.objects.filter(event=e).count()
    tickets = Ticket.objects.filter(event=e).count()
    r = client(organizer).delete(f"/api/events/events/{e.id}/")
    gone = not Event.objects.filter(id=e.id).exists()
    left = Booking.objects.filter(event_id=e.id).count() + Ticket.objects.filter(event_id=e.id).count()
    return ("broken" if gone and left == 0 else "working"), (
        f"HTTP {r.status_code}, event deleted with {bookings} confirmed booking and {tickets} paid ticket row, {left} rows left."
    )


prove("event", "wizard draft", "published", "organizer", line("events/views.py", "instance.status = EventDraft.Status.PUBLISHED"), event_wizard_publish, r"event-drafts/\$\{[^}]+\}/publish")
prove("event", "published", "published (publish again)", "organizer", line("events/views.py", "_upsert_event_from_draft(instance, request=request, event=published_event)"), event_publish_twice, r"event-drafts/\$\{[^}]+\}/publish")
prove("event", "draft event", "published (direct)", "organizer", line("events/views.py", "event.status = 'published'"), event_direct_publish, r"api/events/(events/)?\$\{[^}]+\}/publish")
prove("event", "published", "draft (ignored)", "organizer", line("events/serializer.py", "read_only_fields = ['id', 'user', 'created_at', 'updated_at', 'status', 'published_at']"), event_back_to_draft)
prove("event", "published", "published with is_draft true", "organizer", line("events/serializer.py", "'is_draft',"), event_flags_disagree)
prove("event", "published", "deleted", "organizer", line("tickets/models.py", "event = models.ForeignKey('events.Event', on_delete=models.CASCADE"), event_delete)
static("event", "published", "cancelled", "organizer", line("events/models.py", "choices=[('draft', 'Draft'), ('published', 'Published')]"), "The status field has two values, so an event cannot be cancelled.")


# ---------------------------------------------------------------- booking request
def request_create():
    req = new_request(resource("artist"), draft=new_draft())
    return ("working" if req.status == "pending" else "broken"), f"Request {req.status}, expires in 48 hours."


def request_approve_draft():
    req = new_request(resource("artist"), draft=new_draft())
    r = approve(req)
    req.refresh_from_db()
    has = Booking.objects.filter(source_request=req).exists()
    return ("working" if req.status == "approved" and not has else "broken"), f"HTTP {r.status_code}, {req.status}, booking made: {has}."


def request_approve_event():
    res = resource("venue")
    req = new_request(res, event=new_event())
    r = approve(req)
    req.refresh_from_db()
    b = Booking.objects.filter(source_request=req).first()
    return ("working" if req.status == "approved" and b and b.status == "confirmed" else "broken"), (
        f"HTTP {r.status_code}, {req.status}, booking {b.status if b else None}, slot {reserved(res)} of 1."
    )


def request_approve_200():
    res = resource("venue")
    req = new_request(res, event=new_event(), attendees=200)
    r = approve(req)
    req.refresh_from_db()
    if r.status_code == 409 and req.status == "pending":
        return "broken", f"HTTP {r.status_code}, stays {req.status}: 200 guests compared with a slot capacity of 1."
    booking = Booking.objects.filter(source_request=req).first()
    guests = booking.attendee_count if booking else None
    ok = r.status_code == 200 and req.status == "approved" and guests == 200 and reserved(res) == 1
    return ("working" if ok else "broken"), (
        f"HTTP {r.status_code}, {req.status}, booking {booking.status if booking else None} "
        f"with {guests} guests, slot {reserved(res)} of 1."
    )


def request_simple(path, expect, first_counter=False, by_owner=True):
    def run():
        req = new_request(resource("artist"), draft=new_draft())
        if first_counter:
            counter(req)
        actor = req.resource.owner if by_owner else organizer
        r = counter(req) if path == "counter" else post(actor, f"{API}/requests/{req.id}/{path}/")
        req.refresh_from_db()
        return ("working" if req.status == expect else "broken"), f"HTTP {r.status_code}, {req.status}."
    return run


def request_expire():
    req = new_request(resource("artist"), draft=new_draft())
    BookingRequest.objects.filter(id=req.id).update(expires_at=timezone.now() - dt.timedelta(hours=1))
    call_command("expire_pending_booking_requests", verbosity=0)
    req.refresh_from_db()
    return ("working" if req.status == "expired" else "broken"), f"Command run by hand, request {req.status}."


def counter_never_expires():
    req = new_request(resource("artist"), draft=new_draft())
    counter(req)
    BookingRequest.objects.filter(id=req.id).update(expires_at=timezone.now() - dt.timedelta(hours=1))
    call_command("expire_pending_booking_requests", verbosity=0)
    req.refresh_from_db()
    return ("missing" if req.status == "counter_proposed" else "working"), f"Past its expiry and the command ran: stays {req.status}."


def approved_cannot_withdraw():
    req = new_request(resource("artist"), draft=new_draft())
    approve(req)
    r = post(organizer, f"{API}/requests/{req.id}/withdraw/")
    req.refresh_from_db()
    return ("missing" if r.status_code == 400 and req.status == "approved" else "working"), (
        f"HTTP {r.status_code}, stays {req.status}: the organizer has no way to back out before publish."
    )


def failed_hold_publish():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft, attendees=200)
    approve(req)
    held = hold(draft, req)
    published = publish(draft)
    summary = published.json().get("booking_publish_summary") or {}
    req.refresh_from_db()
    has = Booking.objects.filter(source_request=req).exists()
    retry = hold(draft, req)
    readers = screens(r"booking_publish_summary")
    return ("working" if has else "broken"), (
        f"Hold HTTP {held.status_code}, publish HTTP {published.status_code}, skipped {summary.get('skipped_request_ids') == [req.id]}, "
        f"request {req.status} with {'a booking' if has else 'no booking'}, retry HTTP {retry.status_code}, screens reading the summary: {len(readers)}."
    )


S = "scheduling/services.py"
prove("request", "none", "pending", "organizer", line(S, "status=BookingRequest.Status.PENDING,"), request_create, r"\bcreateRequest\b")
prove("request", "pending", "approved (draft path)", "provider", line(S, "locked_request.status = BookingRequest.Status.APPROVED", 1), request_approve_draft, r"\bapproveRequest\b")
prove("request", "pending", "approved + booking (event path)", "provider", line(S, "locked_request.status = BookingRequest.Status.APPROVED", 2), request_approve_event, r"\bapproveRequest\b")
CAPACITY_CHECK = next(n for n in ("if slot.capacity_remaining < attendee_count:", "if slot.capacity_remaining < BOOKING_CAPACITY_UNITS:") if n in (BACKEND / S).read_text())
prove("request", "pending", "approved, 200 guests", "provider", line(S, CAPACITY_CHECK), request_approve_200, r"\bapproveRequest\b")
prove("request", "pending", "declined", "provider", line(S, "locked_request.status = BookingRequest.Status.DECLINED", 1), request_simple("decline", "declined"), r"\bdeclineRequest\b")
prove("request", "pending", "counter_proposed", "provider", line(S, "locked_request.status = BookingRequest.Status.COUNTER_PROPOSED"), request_simple("counter", "counter_proposed"), r"\bcounterPropose\b")
prove("request", "counter_proposed", "approved", "organizer", line(S, "locked_request.status = BookingRequest.Status.APPROVED", 3), request_simple("accept-counter", "approved", True, False), r"\bacceptCounter\b")
prove("request", "counter_proposed", "declined", "organizer", line(S, "locked_request.status = BookingRequest.Status.DECLINED", 2), request_simple("reject-counter", "declined", True, False), r"\brejectCounter\b")
prove("request", "pending", "withdrawn", "organizer", line(S, "locked_request.status = BookingRequest.Status.WITHDRAWN"), request_simple("withdraw", "withdrawn", False, False), r"\bwithdrawRequest\b")
prove("request", "counter_proposed", "withdrawn", "organizer", line(S, "locked_request.status = BookingRequest.Status.WITHDRAWN"), request_simple("withdraw", "withdrawn", True, False), r"\bwithdrawRequest\b")
prove("request", "pending", "expired", "nobody", line(S, "status=BookingRequest.Status.EXPIRED,"), request_expire, runner=True)
prove("request", "counter_proposed", "expired", "nobody", line(S, "BookingRequest.objects.filter(status=BookingRequest.Status.PENDING, expires_at__lt=now)"), counter_never_expires)
prove("request", "approved, no booking", "withdrawn", "organizer", line(S, "withdrawable = {BookingRequest.Status.PENDING, BookingRequest.Status.COUNTER_PROPOSED}"), approved_cannot_withdraw)
prove("request", "approved, hold refused", "published with no booking", "organizer", line(S, "skipped_request_ids.append(request.id)"), failed_hold_publish)
static("request", "none", "draft", "nobody", line("scheduling/models.py", 'DRAFT = "draft", "Draft"'), "No code writes BookingRequest.Status.DRAFT.")


# ---------------------------------------------------------------- hold
def hold_start():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft)
    approve(req)
    r = hold(draft, req)
    req.refresh_from_db()
    s = req.checkout_session
    return ("working" if s and s.status == "active" and reserved(res) == 1 else "broken"), (
        f"HTTP {r.status_code}, session {s.status if s else None}, slot {reserved(res)} of 1."
    )


def hold_instant():
    res = resource("artist", 1)
    ResourcePolicy.objects.update_or_create(resource=res, defaults={"booking_mode": ResourcePolicy.BookingMode.INSTANT})
    draft = new_draft()
    req = new_request(res, draft=draft)
    r = approve(req)
    req.refresh_from_db()
    s = req.checkout_session
    return ("working" if s and s.status == "active" and reserved(res) == 1 else "broken"), (
        f"HTTP {r.status_code}, session {s.status if s else None}, slot {reserved(res)} of 1."
    )


def hold_finalize():
    booking, res = held_booking()
    s = booking.source_request.checkout_session
    return ("working" if s.status == "finalized" and booking.status == "confirmed" and reserved(res) == 1 else "broken"), (
        f"Session {s.status}, booking {booking.status}, slot {reserved(res)} of 1."
    )


def hold_release():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft)
    approve(req)
    hold(draft, req)
    req.refresh_from_db()
    s = req.checkout_session
    r = post(organizer, f"{API}/checkout-sessions/{s.id}/release/")
    s.refresh_from_db()
    return ("working" if s.status == "released" and reserved(res) == 0 else "broken"), f"HTTP {r.status_code}, session {s.status}, slot {reserved(res)} of 1."


def hold_expire():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft)
    approve(req)
    hold(draft, req)
    req.refresh_from_db()
    s = req.checkout_session
    CheckoutSession.objects.filter(id=s.id).update(hold_expires_at=timezone.now() - dt.timedelta(minutes=1))
    call_command("expire_checkout_holds", verbosity=0)
    s.refresh_from_db()
    return ("working" if s.status == "expired" and reserved(res) == 0 else "broken"), f"Command run by hand, session {s.status}, slot {reserved(res)} of 1."


def hold_lapses_unattended():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft)
    approve(req)
    hold(draft, req)
    req.refresh_from_db()
    s = req.checkout_session
    past = timezone.now() - dt.timedelta(minutes=1)
    CheckoutSession.objects.filter(id=s.id).update(hold_expires_at=past)
    BookingRequest.objects.filter(id=req.id).update(draft_hold_expires_at=past)
    publish(draft)
    s.refresh_from_db()
    has = Booking.objects.filter(source_request=req).exists()
    leaked = s.status == "active" and reserved(res) == 1 and not has
    after_publish = reserved(res)
    call_command("expire_checkout_holds", verbosity=0)
    return ("broken" if leaked else "working"), (
        f"Hold ran out, publish ran: session {s.status}, booking made: {has}, slot {after_publish} of 1 until the expiry command is run by hand, then {reserved(res)} of 1."
    )


def approved_no_hold_publish():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft)
    approve(req)
    published = publish(draft)
    req.refresh_from_db()
    has = Booking.objects.filter(source_request=req).exists()
    retry = hold(draft, req)
    if retry.status_code < 400:
        publish(draft)
        made = Booking.objects.filter(source_request=req).count()
        return ("working" if made == 1 else "broken"), (
            f"Publish HTTP {published.status_code} skipped it, a later hold returned HTTP {retry.status_code}, and publishing again made {made} booking."
        )
    stuck = req.status == "approved" and not has and retry.status_code >= 400
    return ("broken" if stuck else "working"), (
        f"Publish HTTP {published.status_code}, request {req.status} with no booking, a later hold returns HTTP {retry.status_code}."
    )


def pending_at_publish_then_accept():
    res = resource("artist")
    draft = new_draft()
    req = new_request(res, draft=draft)
    publish(draft)
    req.refresh_from_db()
    moved = req.event_id is not None and req.event_draft_id is None
    r = approve(req)
    req.refresh_from_db()
    b = Booking.objects.filter(source_request=req).first()
    ok = moved and req.status == "approved" and b and b.status == "confirmed"
    return ("working" if ok else "broken"), (
        f"Request moved to the event: {moved}. Accept HTTP {r.status_code}, booking {b.status if b else None}, slot {reserved(res)} of 1."
    )


prove("hold", "approved", "active", "organizer", line(S, "def start_checkout_session("), hold_start, r"\bstartCheckout\b")
prove("hold", "pending", "active (instant mode)", "provider", line(S, "is_instant_mode = policy and"), hold_instant, r"\bapproveRequest\b")
prove("hold", "active", "finalized", "organizer", line(S, "session.status = CheckoutSession.Status.FINALIZED"), hold_finalize, r"event-drafts/\$\{[^}]+\}/publish")
prove("hold", "active", "released", "organizer", line(S, "locked_session.status = status"), hold_release, r"\breleaseCheckout\b")
prove("hold", "active", "expired", "nobody", line(S, "def expire_checkout_sessions("), hold_expire, runner=True)
prove("hold", "active past its time", "still active, slot still taken", "nobody", line(S, "if _request_checkout_session_is_active(request, now):"), hold_lapses_unattended)
prove("request", "approved, no hold", "published with no booking", "organizer", line(S, "skipped_request_ids.append(request.id)"), approved_no_hold_publish)
prove("request", "pending at publish", "approved + booking", "provider", line(S, "BookingRequest.objects.filter(event_draft=draft).exclude("), pending_at_publish_then_accept, r"\bapproveRequest\b")


# ---------------------------------------------------------------- booking
def booking_from_publish():
    booking, res = held_booking()
    return ("working" if booking.status == "confirmed" else "broken"), f"Booking {booking.status} at publish, slot {reserved(res)} of 1."


def booking_direct():
    res = resource("vendor")
    ResourcePolicy.objects.update_or_create(resource=res, defaults={"booking_mode": ResourcePolicy.BookingMode.INSTANT})
    e = new_event()
    a, b = window(res)
    r = post(organizer, f"{API}/bookings/create/", {"event_id": e.id, "resource_id": res.id, "start_at": a.isoformat(), "end_at": b.isoformat(), "attendee_count": 1})
    bk = Booking.objects.filter(event=e, resource=res).first()
    return ("working" if bk and bk.status == "confirmed" else "broken"), f"HTTP {r.status_code}, booking {bk.status if bk else None}."


def booking_cancel():
    booking, res = held_booking()
    r = post(organizer, f"{API}/bookings/{booking.id}/cancel/", {"reason": "proof"})
    booking.refresh_from_db()
    return ("working" if booking.status == "cancelled" and reserved(res) == 0 else "broken"), f"HTTP {r.status_code}, {booking.status}, slot {reserved(res)} of 1."


def booking_cancel_late():
    booking, res = held_booking()
    Booking.objects.filter(id=booking.id).update(start_at=timezone.now() + dt.timedelta(hours=1), end_at=timezone.now() + dt.timedelta(hours=3))
    r = post(organizer, f"{API}/bookings/{booking.id}/cancel/", {"reason": "proof"})
    booking.refresh_from_db()
    return ("working" if r.status_code == 400 and booking.status == "confirmed" else "broken"), f"HTTP {r.status_code}, stays {booking.status} inside the 24-hour window."


def booking_reschedule():
    booking, res = held_booking()
    a, b = window(res, DAY + dt.timedelta(days=1))
    r = post(organizer, f"{API}/bookings/{booking.id}/reschedule/", {"new_start_at": a.isoformat(), "new_end_at": b.isoformat()})
    booking.refresh_from_db()
    moved = booking.start_at == a and reserved(res) == 0 and reserved(res, DAY + dt.timedelta(days=1)) == 1
    return ("working" if r.status_code == 200 and moved else "broken"), (
        f"HTTP {r.status_code}, {booking.status}, old slot {reserved(res)} of 1, new slot {reserved(res, DAY + dt.timedelta(days=1))} of 1."
    )


def booking_complete_early():
    booking, res = held_booking()
    r = post(res.owner, f"{API}/bookings/{booking.id}/complete/")
    booking.refresh_from_db()
    days = (booking.start_at - timezone.now()).days
    return ("broken" if booking.status == "completed" and days > 0 else "working"), (
        f"HTTP {r.status_code}, {booking.status} while the booking starts in {days} days."
    )


def booking_terminal():
    booking, res = held_booking()
    planned = {"start_at": booking.start_at, "end_at": booking.end_at}
    started = timezone.now() - dt.timedelta(hours=2)
    Booking.objects.filter(id=booking.id).update(start_at=started, end_at=started + dt.timedelta(hours=1))
    done = post(res.owner, f"{API}/bookings/{booking.id}/complete/")
    # The planned future time puts the cancel past the 24-hour rule, so only the completed state can refuse it.
    Booking.objects.filter(id=booking.id).update(**planned)
    r = post(organizer, f"{API}/bookings/{booking.id}/cancel/")
    booking.refresh_from_db()
    ok = done.status_code == 200 and r.status_code == 400 and booking.status == "completed"
    return ("working" if ok else "broken"), f"Complete HTTP {done.status_code}, cancel HTTP {r.status_code}, stays {booking.status}."


prove("booking", "none", "confirmed (at publish)", "organizer", line(S, "status=Booking.Status.CONFIRMED,"), booking_from_publish, r"event-drafts/\$\{[^}]+\}/publish")
prove("booking", "none", "confirmed (direct)", "organizer", line("scheduling/views.py", "booking, created = create_booking("), booking_direct, r"\bcreateBooking\b")
prove("booking", "confirmed", "cancelled", "organizer or provider", line(S, "locked_booking.status = Booking.Status.CANCELLED"), booking_cancel, r"\bcancelBooking\b")
prove("booking", "confirmed", "cancelled, inside 24 hours (refused)", "organizer", line("scheduling/views.py", "Cancellation window has passed"), booking_cancel_late, r"\bcancelBooking\b")
prove("booking", "confirmed", "confirmed (rescheduled)", "organizer or provider", line(S, "locked_booking.status = Booking.Status.CONFIRMED"), booking_reschedule, r"\brescheduleBooking\b")
prove("booking", "confirmed", "completed, before it happens", "provider", line(S, "locked_booking.status = Booking.Status.COMPLETED"), booking_complete_early, r"\bcompleteBooking\b")
prove("booking", "completed", "cancelled (refused)", "organizer", line(S, "if locked_booking.status in {Booking.Status.CANCELLED, Booking.Status.COMPLETED, Booking.Status.EXPIRED}:"), booking_terminal, r"\bcancelBooking\b")
for state, constant in (("hold", 'HOLD = "hold"'), ("in_progress", 'IN_PROGRESS = "in_progress"'), ("reschedule_pending", 'RESCHEDULE_PENDING = "reschedule_pending"'), ("disputed", 'DISPUTED = "disputed"')):
    static("booking", "confirmed" if state != "hold" else "none", state, "nobody", line("scheduling/models.py", constant), f"No code writes Booking.Status.{state.upper()}.")
static("booking", "confirmed", "expired", "nobody", line("scheduling/models.py", 'EXPIRED = "expired"', 3), "No code writes Booking.Status.EXPIRED.")


# ---------------------------------------------------------------- ticket
TICKETS = "/api/tickets/tickets/"
owners = set(MarketplaceResource.objects.values_list("owner_id", flat=True))
buyer = User.objects.exclude(id__in=owners | {72}).order_by("id").first()
other = User.objects.exclude(id__in=owners | {72, buyer.id}).order_by("id").first()


def ticket_reserve():
    e = new_event()
    r = client(buyer).post(TICKETS, {"event": e.id, "buyer": buyer.id, "quantity": 2}, format="json")
    t = Ticket.objects.filter(event=e, buyer=buyer).first()
    return ("working" if t and t.payment_status == "reserved" else "broken"), f"HTTP {r.status_code}, ticket {t.payment_status if t else None}."


def ticket_needs_buyer_field():
    e = new_event()
    r = client(buyer).post(TICKETS, {"event": e.id, "quantity": 1}, format="json")
    return ("broken" if r.status_code == 400 else "working"), f"HTTP {r.status_code} when the body leaves out the buyer id the server then overwrites."


def ticket_mark_paid():
    e = new_event()
    t = Ticket.objects.create(event=e, buyer=buyer, quantity=1)
    r = client(buyer).patch(f"{TICKETS}{t.id}/", {"payment_status": "paid"}, format="json")
    t.refresh_from_db()
    if t.payment_status != "paid":
        return "working", f"HTTP {r.status_code}: the buyer's change was ignored and the ticket stays {t.payment_status}."
    return "broken", f"HTTP {r.status_code}: the buyer set their own ticket to {t.payment_status} with no payment."


def ticket_create_paid():
    e = new_event()
    r = client(buyer).post(TICKETS, {"event": e.id, "buyer": buyer.id, "quantity": 1, "payment_status": "paid"}, format="json")
    t = Ticket.objects.filter(event=e, buyer=buyer).first()
    return ("broken" if t and t.payment_status == "paid" else "working"), f"HTTP {r.status_code}, ticket created as {t.payment_status if t else None}."


def ticket_draft_event():
    e = new_event("draft")
    r = client(buyer).post(TICKETS, {"event": e.id, "buyer": buyer.id, "quantity": 1}, format="json")
    return ("broken" if r.status_code == 201 else "working"), f"HTTP {r.status_code} for an event that is still a draft."


def ticket_over_limit():
    e = new_event()
    r = client(buyer).post(TICKETS, {"event": e.id, "buyer": buyer.id, "quantity": e.max_tickets_per_buyer + 1}, format="json")
    return ("broken" if r.status_code == 201 else "working"), f"HTTP {r.status_code} for {e.max_tickets_per_buyer + 1} tickets with a limit of {e.max_tickets_per_buyer}."


def ticket_give_away():
    e = new_event()
    t = Ticket.objects.create(event=e, buyer=buyer, quantity=1)
    r = client(buyer).patch(f"{TICKETS}{t.id}/", {"buyer": other.id}, format="json")
    t.refresh_from_db()
    return ("broken" if t.buyer_id == other.id else "working"), f"HTTP {r.status_code}: the ticket's buyer changed to another account: {t.buyer_id == other.id}."


def ticket_anonymous():
    r = client().get(TICKETS)
    return ("broken" if r.status_code >= 500 else "working"), f"HTTP {r.status_code} for a visitor who is not logged in."


T = "tickets/views.py"
prove("ticket", "none", "reserved", "ticket buyer", line(T, "serializer.save(buyer=self.request.user)"), ticket_reserve, r"api/tickets|/tickets/\$\{|createTicket|reserveTicket")
prove("ticket", "none", "reserved, buyer id left out", "ticket buyer", line("tickets/serializers.py", "fields = ["), ticket_needs_buyer_field)
prove("ticket", "reserved", "paid, no payment", "ticket buyer", line("tickets/serializers.py", "fields = ["), ticket_mark_paid)
prove("ticket", "none", "paid, no payment", "ticket buyer", line("tickets/serializers.py", "fields = ["), ticket_create_paid)
prove("ticket", "none", "reserved on a draft event", "ticket buyer", line(T, "def perform_create"), ticket_draft_event)
prove("ticket", "none", "reserved over the buyer limit", "ticket buyer", line(T, "def perform_create"), ticket_over_limit)
prove("ticket", "reserved", "moved to another account", "ticket buyer", line("tickets/serializers.py", "fields = ["), ticket_give_away)
prove("ticket", "none", "list, not logged in", "visitor", line(T, "permission_classes"), ticket_anonymous)

json.dump(rows, open(sys.argv[1], "w"), indent=1, ensure_ascii=False)
counts = {}
for row in rows:
    counts.setdefault(row["machine"], {}).setdefault(row["mark"], 0)
    counts[row["machine"]][row["mark"]] += 1
print(json.dumps(counts))
print("rows", len(rows), "errors", sum(r["mark"] == "error" for r in rows))
