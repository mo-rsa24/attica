#!/usr/bin/env python3
"""Read booking request 39 out of the failed-hold database copy into the small tables its picture draws.

Opens /tmp/attica-loop-arch/record/db.sqlite3 read-only and stops unless its sha256 is the expected one,
before and after. Every value in the CSV files comes from a query below or from failed-hold-screen.json.
Every application file:line is checked against commit e86185c, and a line that does not hold its
expected text stops the run. People appear only as role and id.

    python3 -I request-39-read.py
"""

import csv
import hashlib
import json
import sqlite3
import subprocess
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
DB = Path("/tmp/attica-loop-arch/record/db.sqlite3")
SHA256 = "cea9504881c6093ddcec0415e4bb323251b105e68f0d951e4deb5aaba4c5da79"
COMMIT = "e86185c"
REQUEST, DRAFT, EVENT, RESOURCE, ORGANIZER, OWNER, SLOT = 39, 46, 49, 2, 72, 64, 2516

SERVICES = "backend/main/scheduling/services.py"
VIEWS = "backend/main/events/views.py"
REVIEW = "frontend/src/ListingReview.jsx"
CODE = {
    "request_created": (SERVICES, 505, "BookingRequest.objects.create("),
    "audit_created": (SERVICES, 520, 'action="request.created"'),
    "outbox_created": (SERVICES, 531, 'event_type="request.created"'),
    "notify_owner": (SERVICES, 548, "NotificationType.BOOKING_REQUEST"),
    "approved": (SERVICES, 767, "locked_request.status = BookingRequest.Status.APPROVED"),
    "audit_accepted": (SERVICES, 806, 'action="request.accepted_pending_checkout"'),
    "outbox_accepted": (SERVICES, 813, 'event_type="request.accepted_pending_checkout"'),
    "notify_accepted": (SERVICES, 887, "NotificationType.BOOKING_CONFIRMED"),
    "capacity_check": (SERVICES, 358, "slot.capacity_remaining < attendee_count"),
    "reserve": (SERVICES, 369, 'capacity_reserved=F("capacity_reserved")'),
    "incident": (SERVICES, 392, "_record_conflict_incident("),
    "hold_transaction": (SERVICES, 1311, "with transaction.atomic():"),
    "wrong_draft": (SERVICES, 1335, "must belong to the same event draft"),
    "session": (SERVICES, 1363, "checkout_session = CheckoutSession.objects.create("),
    "hold_fields": (SERVICES, 1397, "locked_request.checkout_session = checkout_session"),
    "notify_hold": (SERVICES, 1428, "NotificationType.BOOKING_CONFIRMED"),
    "audit_hold": (SERVICES, 1445, 'action="checkout.started"'),
    "outbox_hold": (SERVICES, 1455, 'event_type="checkout.started"'),
    "booking": (SERVICES, 677, "booking = Booking.objects.create("),
    "audit_booking": (SERVICES, 705, 'action="booking.created"'),
    "outbox_booking": (SERVICES, 715, 'event_type="booking.confirmed"'),
    "ready_check": (SERVICES, 1856, "is_booking_request_ready_for_publish(request, now)"),
    "notify_final_owner": (SERVICES, 1879, "NotificationType.BOOKING_CONFIRMED"),
    "notify_final_organizer": (SERVICES, 1892, "NotificationType.BOOKING_CONFIRMED"),
    "draft_cleared": (SERVICES, 1914, "request.event_draft = None"),
    "skipped": (SERVICES, 1924, "skipped_request_ids.append(request.id)"),
    "draft_published": (VIEWS, 505, "instance.published_at = timezone.now()"),
    "event_created": (VIEWS, 421, "return Event.objects.create("),
    "draft_points": (VIEWS, 522, 'draft_payload["published_event_id"] = published_event.id'),
    "event_date": (VIEWS, 355, "timezone.localdate()"),
    "popup_groups": (REVIEW, 42, "if (r.status === 'approved') groups.approved.push(r);"),
    "popup_label": (REVIEW, 75, ">Confirmed</span>"),
}
SHORT = {SERVICES: "services.py", VIEWS: "events/views.py", REVIEW: "ListingReview.jsx"}
SOURCES = {}


def ref(name):
    path, line, needle = CODE[name]
    if path not in SOURCES:
        SOURCES[path] = subprocess.run(["git", "-C", str(REPO), "show", f"{COMMIT}:{path}"], check=True,
                                       capture_output=True, text=True).stdout.splitlines()
    text = SOURCES[path][line - 1]
    if needle not in text:
        raise SystemExit(f"{path}:{line} at {COMMIT} does not hold {needle!r}: {text.strip()!r}")
    return f"{SHORT[path]}:{line}"


def local_ref(name, line, needle):
    text = (HERE / name).read_text().splitlines()[line - 1]
    if needle not in text:
        raise SystemExit(f"{name}:{line} does not hold {needle!r}: {text.strip()!r}")
    return f"{name}:{line}"


def checksum():
    digest = hashlib.sha256(DB.read_bytes()).hexdigest()
    if digest != SHA256:
        raise SystemExit(f"{DB} has sha256 {digest}, expected {SHA256}")
    return digest


def write(name, header, rows):
    with open(HERE / f"request-39-{name}.csv", "w", newline="") as handle:
        out = csv.writer(handle)
        out.writerow(header)
        out.writerows(rows)
    print(f"request-39-{name}.csv: {len(rows)} rows")


def rows_text(count):
    return "1 row" if count == 1 else f"{count} rows"


def after(first, moment):
    gap = (datetime.fromisoformat(moment) - datetime.fromisoformat(first)).total_seconds()
    return "first row" if gap == 0 else (f"+{gap * 1000:.1f} ms" if gap < 1 else f"+{gap:.3f} s")


def main():
    print("sha256 before:", checksum())
    screen = json.loads((HERE / "failed-hold-screen.json").read_text())
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    one = lambda sql, *args: con.execute(sql, args).fetchone()
    count = lambda sql, *args: one(sql, *args)[0]

    request = one("select * from scheduling_bookingrequest where id=?", REQUEST)
    draft = one("select * from events_eventdraft where id=?", DRAFT)
    event = one("select * from events_event where id=?", EVENT)
    slot = one("select * from scheduling_availabilityslot where id=?", SLOT)
    resource = one("select id, resource_type, artist_id, owner_id, timezone, is_active "
                   "from scheduling_marketplaceresource where id=?", RESOURCE)
    audits = con.execute("select * from scheduling_auditlog where target_type='BookingRequest' and target_id=? order by id",
                         (str(REQUEST),)).fetchall()
    outbox = con.execute("select * from scheduling_outboxevent where aggregate_type='booking_request' and aggregate_id=? "
                         "order by id", (str(REQUEST),)).fetchall()
    notes = con.execute("select * from notifications_notification where json_extract(data,'$.request_id')=? order by id",
                        (REQUEST,)).fetchall()
    bookings = count("select count(*) from scheduling_booking where source_request_id=?", REQUEST)
    sessions = count("select count(*) from scheduling_checkoutsession where event_draft_id=?", DRAFT)
    incidents = count("select count(*) from scheduling_bookingconflictincident where json_extract(details,'$.request_id')=?",
                      REQUEST)
    published_id = json.loads(draft["data"]).get("published_event_id")

    facts = {
        "request is approved": request["status"] == "approved",
        "request sits on event 49 with no draft": request["event_id"] == EVENT and request["event_draft_id"] is None,
        "the listing owner reviewed it": request["reviewed_by_id"] == resource["owner_id"] == OWNER,
        "request has no hold": request["checkout_session_id"] is None and request["draft_hold_expires_at"] is None,
        "draft points at event 49": draft["status"] == "published" and published_id == EVENT,
        "no booking, session or incident": (bookings, sessions, incidents) == (0, 0, 0),
        "slot capacity 1 with 0 reserved": (slot["capacity_total"], slot["capacity_reserved"]) == (1, 0),
        "two audit, two outbox, two notification rows": (len(audits), len(outbox), len(notes)) == (2, 2, 2),
        "screen record shows request 39 skipped": screen["booking_publish_summary"]["skipped_request_ids"] == [REQUEST]
        and screen["booking_publish_summary"]["finalized_request_ids"] == [],
        "publish answered HTTP 200 with no warning": screen["publish_status"] == 200
        and screen["warning_on_page_after_publish"] is None,
        "the popup listed it under Confirmed": screen["resource_shown_under_confirmed"] is True,
        "screen record agrees with the rows": screen["after_publish"]["request_status"] == request["status"]
        and screen["after_publish"]["bookings_for_request"] == bookings
        and screen["after_publish"]["draft_status"] == draft["status"],
    }
    wrong = [name for name, holds in facts.items() if not holds]
    if wrong:
        raise SystemExit("the rows contradict the picture: " + "; ".join(wrong))

    first = draft["created_at"]
    events = [
        (first, "events_eventdraft", DRAFT, "draft created", local_ref("failed-hold-data.py", 32, "EventDraft.objects.create")),
        (request["created_at"], "scheduling_bookingrequest", REQUEST, json.loads(audits[0]["after_data"])["status"], ref("request_created")),
        (audits[0]["created_at"], "scheduling_auditlog", audits[0]["id"], audits[0]["action"], ref("audit_created")),
        (outbox[0]["created_at"], "scheduling_outboxevent", outbox[0]["id"], outbox[0]["event_type"], ref("outbox_created")),
        (notes[0]["created_at"], "notifications_notification", notes[0]["id"], f"{notes[0]['notification_type']}, to owner {notes[0]['recipient_id']}", ref("notify_owner")),
        (request["reviewed_at"], "scheduling_bookingrequest", REQUEST, f"{request['status']} by owner {request['reviewed_by_id']}", ref("approved")),
        (audits[1]["created_at"], "scheduling_auditlog", audits[1]["id"], audits[1]["action"], ref("audit_accepted")),
        (outbox[1]["created_at"], "scheduling_outboxevent", outbox[1]["id"], outbox[1]["event_type"], ref("outbox_accepted")),
        (notes[1]["created_at"], "notifications_notification", notes[1]["id"], f"{notes[1]['notification_type']}, to organizer {notes[1]['recipient_id']}", ref("notify_accepted")),
        (draft["published_at"], "events_eventdraft", DRAFT, "published", ref("draft_published")),
        (event["created_at"], "events_event", EVENT, event["status"], ref("event_created")),
        (draft["updated_at"], "events_eventdraft", DRAFT, f"published_event_id {published_id}", ref("draft_points")),
        (request["updated_at"], "scheduling_bookingrequest", REQUEST, f"still {request['status']}, event {request['event_id']}, draft cleared", ref("draft_cleared")),
    ]
    if [moment for moment, *_ in events] != sorted(moment for moment, *_ in events):
        raise SystemExit("the written rows are not in time order")
    write("rows-written", ["record", "step", "when (UTC)", "after", "table", "row", "what the row says", "written by"],
          [[REQUEST, n, moment, after(first, moment), table, row, state, code]
           for n, (moment, table, row, state, code) in enumerate(events, 1)])

    hold_error = screen["hold_before_publish"].split(" for window")[0]
    retry_error = screen["after_publish"]["retry_hold"]
    skipped = ", ".join(str(i) for i in screen["booking_publish_summary"]["skipped_request_ids"])
    write("no-row-moments", ["record", "comes after step", "what happened", "code", "result", "rows left"],
          [[REQUEST, 9, f"hold tried: {request['attendee_count']} guests against capacity {slot['capacity_total']}", ref("capacity_check"), hold_error, rows_text(sessions + incidents)],
           [REQUEST, 9, "review popup reads status approved", f"{ref('popup_groups')}, {ref('popup_label')}", "listed under Confirmed", rows_text(0)],
           [REQUEST, 12, "publish looks for a live hold, finds none", f"{ref('ready_check')}, {ref('skipped')}", f"skipped_request_ids: {skipped}", rows_text(bookings)],
           [REQUEST, 13, "hold tried again after publish", ref("wrong_draft"), retry_error, rows_text(sessions + incidents)]])

    audit_hold = count("select count(*) from scheduling_auditlog a, json_each(a.after_data,'$.request_ids') j where a.action='checkout.started' and j.value=?", REQUEST)
    outbox_hold = count("select count(*) from scheduling_outboxevent o, json_each(o.payload,'$.request_ids') j where o.event_type='checkout.started' and j.value=?", REQUEST)
    notify_hold = count("select count(*) from notifications_notification where json_extract(data,'$.request_id')=? and json_extract(data,'$.checkout_session_id') is not null", REQUEST)
    audit_booking = count("select count(*) from scheduling_auditlog where action='booking.created' and target_type='Booking' and target_id in (select cast(id as text) from scheduling_booking where source_request_id=?)", REQUEST)
    outbox_booking = count("select count(*) from scheduling_outboxevent where event_type='booking.confirmed' and aggregate_id in (select cast(id as text) from scheduling_booking where source_request_id=?)", REQUEST)
    final_owner = count("select count(*) from notifications_notification where link_type='confirmed_booking' and recipient_id=? and json_extract(data,'$.request_id')=?", OWNER, REQUEST)
    final_organizer = count("select count(*) from notifications_notification where link_type='confirmed_booking' and recipient_id=? and json_extract(data,'$.request_id')=?", ORGANIZER, REQUEST)
    hold_blank = all(request[c] is None for c in ("checkout_session_id", "checkout_started_at", "draft_hold_expires_at"))
    write("missing-writes", ["record", "a working hold and publish writes", "table", "code", "request 39 has"],
          [[REQUEST, "hold: a checkout session", "scheduling_checkoutsession", ref("session"), rows_text(sessions)],
           [REQUEST, "hold: capacity reserved on the slot", "scheduling_availabilityslot", ref("reserve"), f"capacity_reserved {slot['capacity_reserved']}"],
           [REQUEST, "hold: session and expiry on the request", "scheduling_bookingrequest", ref("hold_fields"), "all blank" if hold_blank else "set"],
           [REQUEST, "hold: owner told it started", "notifications_notification", ref("notify_hold"), rows_text(notify_hold)],
           [REQUEST, "audit: checkout.started", "scheduling_auditlog", ref("audit_hold"), rows_text(audit_hold)],
           [REQUEST, "outbox: checkout.started", "scheduling_outboxevent", ref("outbox_hold"), rows_text(outbox_hold)],
           [REQUEST, "publish: the booking", "scheduling_booking", ref("booking"), rows_text(bookings)],
           [REQUEST, "audit: booking.created", "scheduling_auditlog", ref("audit_booking"), rows_text(audit_booking)],
           [REQUEST, "outbox: booking.confirmed", "scheduling_outboxevent", ref("outbox_booking"), rows_text(outbox_booking)],
           [REQUEST, "publish: owner told it is confirmed", "notifications_notification", ref("notify_final_owner"), rows_text(final_owner)],
           [REQUEST, "publish: organizer told it is confirmed", "notifications_notification", ref("notify_final_organizer"), rows_text(final_organizer)]])

    write("booking-request", ["id", "status", "organizer_id", "resource_id", "event_id", "event_draft_id", "attendee_count",
                              "requested_start_at", "reviewed_by_id", "reviewed_at", "checkout_session_id", "draft_hold_expires_at"],
          [[request[c] for c in ("id", "status", "organizer_id", "resource_id", "event_id", "event_draft_id", "attendee_count",
                                 "requested_start_at", "reviewed_by_id", "reviewed_at", "checkout_session_id", "draft_hold_expires_at")]])
    write("booking", ["record", "source_request_id", "id", "status", "event_id", "start_at"],
          [[REQUEST, "no row", "no row", "no row", "no row", "no row"]])
    write("draft", ["record", "id", "status", "current_step", "published_event_id", "organizer_id", "created_at", "published_at"],
          [[REQUEST, draft["id"], draft["status"], draft["current_step"], published_id, draft["organizer_id"], draft["created_at"], draft["published_at"]]])
    write("event", ["id", "status", "date", "guest_count", "organizer_id", "created_at"],
          [[event[c] for c in ("id", "status", "date", "guest_count", "organizer_id", "created_at")]])
    write("audit", ["record", "id", "action", "actor_id", "status after", "created_at"],
          [[REQUEST, a["id"], a["action"], a["actor_id"], json.loads(a["after_data"]).get("status"), a["created_at"]] for a in audits])
    write("outbox", ["record", "id", "event_type", "status", "attempts", "created_at"],
          [[REQUEST, o["id"], o["event_type"], o["status"], o["attempts"], o["created_at"]] for o in outbox])
    write("notifications", ["record", "id", "notification_type", "link_type", "link_id", "recipient_id", "sender_id", "is_read", "created_at"],
          [[REQUEST, n["id"], n["notification_type"], n["link_type"], n["link_id"], n["recipient_id"], n["sender_id"], n["is_read"], n["created_at"]] for n in notes])
    write("listing", ["id", "resource_type", "artist_id", "owner_id", "timezone", "is_active"], [list(resource)])
    write("slot", ["id", "resource_id", "start_at", "end_at", "capacity_total", "capacity_reserved", "is_bookable", "version"],
          [[slot[c] for c in ("id", "resource_id", "start_at", "end_at", "capacity_total", "capacity_reserved", "is_bookable", "version")]])
    people = [("organizer who asked", request["organizer_id"]), ("listing owner who accepted", request["reviewed_by_id"])]
    write("people", ["record", "role in this request", "user id", "user_type", "is_active"],
          [[REQUEST, role, uid, *one("select user_type, is_active from users_customuser where id=?", uid)] for role, uid in people])

    other_booking_tables = sum(count(f"select count(*) from {t} where event_id=?", EVENT)
                               for t in ("chat_booking", "artists_artistbooking", "locations_venuebooking", "vendors_booking"))
    write("other-tables", ["record", "table", "rows for this record", "why"],
          [[REQUEST, "scheduling_bookingconflictincident", incidents, f"written at {ref('incident')}; the error undoes that transaction ({ref('hold_transaction')})"],
           [REQUEST, "scheduling_calendarevent", count("select count(*) from scheduling_calendarevent where request_id=? or event_id=?", REQUEST, EVENT), f"the whole table holds {count('select count(*) from scheduling_calendarevent')} rows"],
           [REQUEST, "scheduling_idempotencyrecord", count("select count(*) from scheduling_idempotencyrecord where json_extract(response_body,'$.request_id')=?", REQUEST), "the script sent no idempotency key"],
           [REQUEST, "scheduling_review", count("select count(*) from scheduling_review where booking_id in (select id from scheduling_booking where source_request_id=?)", REQUEST), "a review needs a booking"],
           [REQUEST, "tickets_ticket", count("select count(*) from tickets_ticket where event_id=?", EVENT), "event 49 has sold none"],
           [REQUEST, "cart_cartitem", count("select count(*) from cart_cartitem where event_id=?", EVENT), "nothing in a cart for event 49"],
           [REQUEST, "events_promocode", count("select count(*) from events_promocode where event_id=?", EVENT), "no promo code for event 49"],
           [REQUEST, "chat_chatroom, chat_chatbid", count("select count(*) from chat_chatroom where event_id=?", EVENT) + count("select count(*) from chat_chatbid where event_id=?", EVENT), "no chat or bid on event 49"],
           [REQUEST, "events_eventdraftasset", count("select count(*) from events_eventdraftasset where draft_id=?", DRAFT), "draft 46 has no uploads"],
           [REQUEST, "the four retired booking tables", other_booking_tables, "chat, artists, locations, vendors"]])
    ref("event_date")
    con.close()
    print("sha256 after: ", checksum())


if __name__ == "__main__":
    main()
