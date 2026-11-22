#!/usr/bin/env python3
"""Read booking request 14 out of Attica's database into the small tables its picture draws.

Opens backend/main/db.sqlite3 read-only. Every value in the CSV files comes from a query below. Every
file:line reference is checked against the code when this runs, and a line that no longer holds its
expected text stops the run.

    python3 -I read-booking-request-14.py
"""

import csv
import sqlite3
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
DB = REPO / "backend/main/db.sqlite3"
REQUEST, BOOKING, EVENT, ORGANIZER, PROVIDER, RESOURCE, NOTIFICATION = 14, 1, 37, 72, 65, 3, 10

SEED = "backend/main/scheduling/management/commands/seed_booking_workflow.py"
SERVICES = "backend/main/scheduling/services.py"
MODELS = "backend/main/notifications/models.py"
SEED_NAME, SERVICES_NAME, MODELS_NAME = "seed_booking_workflow.py", "services.py", "notifications/models.py"

CODE = {
    "seed_event": (SEED, 329, '"status": "published"', SEED_NAME),
    "seed_request": (SEED, 365, '"status": scenario["request_status"]', SEED_NAME),
    "seed_booking": (SEED, 395, '"status": scenario["booking_status"]', SEED_NAME),
    "seed_notification": (SEED, 469, "NotificationType.BOOKING_CONFIRMED", SEED_NAME),
    "mark_read": (MODELS, 66, "self.is_read = True", MODELS_NAME),
    "audit_request_created": (SERVICES, 520, 'action="request.created"', SERVICES_NAME),
    "outbox_request_created": (SERVICES, 531, 'event_type="request.created"', SERVICES_NAME),
    "notify_provider": (SERVICES, 548, "NotificationType.BOOKING_REQUEST", SERVICES_NAME),
    "reserve": (SERVICES, 638, "_reserve_capacity(slots, attendee_count)", SERVICES_NAME),
    "audit_booking": (SERVICES, 705, 'action="booking.created"', SERVICES_NAME),
    "outbox_booking": (SERVICES, 715, 'event_type="booking.confirmed"', SERVICES_NAME),
    "reviewer": (SERVICES, 913, "locked_request.reviewed_by = reviewer", SERVICES_NAME),
    "audit_approved": (SERVICES, 921, 'action="request.approved"', SERVICES_NAME),
    "outbox_approved": (SERVICES, 928, 'event_type="request.approved"', SERVICES_NAME),
    "notify_organizer": (SERVICES, 943, '"request_id": locked_request.id', SERVICES_NAME),
}


def ref(name):
    path, line, needle, short = CODE[name]
    text = (REPO / path).read_text().splitlines()[line - 1]
    if needle not in text:
        raise SystemExit(f"{path}:{line} no longer holds {needle!r}: {text.strip()!r}")
    return f"{short}:{line}"


def write(name, header, rows):
    with open(HERE / name, "w", newline="") as handle:
        out = csv.writer(handle)
        out.writerow(header)
        out.writerows(rows)
    print(f"{name}: {len(rows)} rows")


def after(first, moment):
    gap = (datetime.fromisoformat(moment) - datetime.fromisoformat(first)).total_seconds()
    return "first row" if gap == 0 else (f"+{gap * 1000:.1f} ms" if gap < 1 else f"+{gap:.1f} s")


def rows_text(count):
    return "1 row" if count == 1 else f"{count} rows"


def main():
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    one = lambda sql, *args: con.execute(sql, args).fetchone()
    count = lambda sql, *args: one(sql, *args)[0]

    event_at = one("select created_at from events_event where id=?", EVENT)[0]
    request_at, request_status, reviewed_by, reviewed_at = one(
        "select created_at, status, reviewed_by_id, reviewed_at from scheduling_bookingrequest where id=?", REQUEST)
    booking_at, booking_status = one("select created_at, status from scheduling_booking where id=?", BOOKING)
    note_at, read_at, note_type = one(
        "select created_at, read_at, notification_type from notifications_notification where id=?", NOTIFICATION)
    write("booking-request-14-states.csv",
          ["record", "order", "when (UTC)", "after", "table", "row", "state", "written by"],
          [[REQUEST, 1, event_at, after(event_at, event_at), "events_event", EVENT, "published", ref("seed_event")],
           [REQUEST, 2, request_at, after(event_at, request_at), "scheduling_bookingrequest", REQUEST, request_status, ref("seed_request")],
           [REQUEST, 3, booking_at, after(event_at, booking_at), "scheduling_booking", BOOKING, booking_status, ref("seed_booking")],
           [REQUEST, 4, note_at, after(event_at, note_at), "notifications_notification", NOTIFICATION, f"{note_type}, unread", ref("seed_notification")],
           [REQUEST, 5, read_at, after(event_at, read_at), "notifications_notification", NOTIFICATION, f"{note_type}, read", ref("mark_read")]])

    audit = "select count(*) from scheduling_auditlog where action=? and target_type=? and target_id=?"
    outbox = "select count(*) from scheduling_outboxevent where event_type=? and aggregate_type=? and aggregate_id=?"
    reserved = one("select capacity_reserved from scheduling_availabilityslot where resource_id=? and start_at<? and end_at>?",
                   RESOURCE, *one("select requested_end_at, requested_start_at from scheduling_bookingrequest where id=?", REQUEST))[0]
    write("booking-request-14-expected-writes.csv",
          ["record", "real accept writes", "table", "code", "this record has"],
          [[REQUEST, "audit: request.created", "scheduling_auditlog", ref("audit_request_created"), rows_text(count(audit, "request.created", "BookingRequest", str(REQUEST)))],
           [REQUEST, "outbox: request.created", "scheduling_outboxevent", ref("outbox_request_created"), rows_text(count(outbox, "request.created", "booking_request", str(REQUEST)))],
           [REQUEST, "provider told of the request", "notifications_notification", ref("notify_provider"), rows_text(count("select count(*) from notifications_notification where notification_type='booking_request' and link_type='booking' and link_id=?", REQUEST))],
           [REQUEST, "capacity reserved on the slot", "scheduling_availabilityslot", ref("reserve"), f"capacity_reserved {reserved}"],
           [REQUEST, "audit: booking.created", "scheduling_auditlog", ref("audit_booking"), rows_text(count(audit, "booking.created", "Booking", str(BOOKING)))],
           [REQUEST, "outbox: booking.confirmed", "scheduling_outboxevent", ref("outbox_booking"), rows_text(count(outbox, "booking.confirmed", "booking", str(BOOKING)))],
           [REQUEST, "who accepted, and when", "scheduling_bookingrequest", ref("reviewer"), "both blank" if reviewed_by is None and reviewed_at is None else "set"],
           [REQUEST, "audit: request.approved", "scheduling_auditlog", ref("audit_approved"), rows_text(count(audit, "request.approved", "BookingRequest", str(REQUEST)))],
           [REQUEST, "outbox: request.approved", "scheduling_outboxevent", ref("outbox_approved"), rows_text(count(outbox, "request.approved", "booking_request", str(REQUEST)))],
           [REQUEST, "organizer told, with both ids", "notifications_notification", ref("notify_organizer"), rows_text(count("select count(*) from notifications_notification where link_type='confirmed_booking' and link_id=? and json_extract(data,'$.request_id')=?", BOOKING, REQUEST))]])

    people = (ORGANIZER, PROVIDER)
    write("booking-request-14-other-tables.csv",
          ["record", "table", "rows for this record", "why"],
          [[REQUEST, "scheduling_checkoutsession", count("select count(*) from scheduling_checkoutsession where id in (select checkout_session_id from scheduling_bookingrequest where id=?)", REQUEST), "only draft-linked requests take a hold"],
           [REQUEST, "scheduling_calendarevent", count("select count(*) from scheduling_calendarevent where booking_id=? or request_id=?", BOOKING, REQUEST), f"table holds {count('select count(*) from scheduling_calendarevent')} rows; no code writes it"],
           [REQUEST, "scheduling_idempotencyrecord", count("select count(*) from scheduling_idempotencyrecord where json_extract(response_body,'$.request_id')=? or json_extract(response_body,'$.booking_id')=?", REQUEST, BOOKING), "written only when a client sends a key"],
           [REQUEST, "scheduling_bookingconflictincident", count("select count(*) from scheduling_bookingconflictincident where resource_id=?", RESOURCE), "written only on a conflict"],
           [REQUEST, "scheduling_review", count("select count(*) from scheduling_review where booking_id=?", BOOKING), "the one review belongs to booking 2"],
           [REQUEST, "chat_chatroom", count("select count(*) from chat_chatroom where organizer_id in (?,?) or vendor_id in (?,?) or event_id=?", *people, *people, EVENT), "no chat between these two accounts"],
           [REQUEST, "chat_chatbid", count("select count(*) from chat_chatbid where organizer_id in (?,?) or vendor_id in (?,?) or event_id=?", *people, *people, EVENT), "no bid between these two accounts"],
           [REQUEST, "the four unused booking tables", sum(count(f"select count(*) from {t} where event_id=?", EVENT) for t in ("chat_booking", "artists_artistbooking", "locations_venuebooking", "vendors_booking")), "chat, artists, locations, vendors"]])

    slot_rows = con.execute(
        "select ?, s.id, s.resource_id, s.start_at, s.end_at, s.capacity_total, s.capacity_reserved, s.is_bookable, s.version "
        "from scheduling_availabilityslot s join scheduling_bookingrequest r on r.id=? "
        "where s.resource_id=r.resource_id and s.start_at<r.requested_end_at and s.end_at>r.requested_start_at",
        (REQUEST, REQUEST)).fetchall()
    write("booking-request-14-slot.csv",
          ["record", "id", "resource_id", "start_at", "end_at", "capacity_total", "capacity_reserved", "is_bookable", "version"],
          slot_rows)

    write("booking-request-14-notification.csv",
          ["record", "id", "notification_type", "link_type", "link_id", "recipient_id", "sender_id", "is_read", "created_at", "read_at", "data"],
          con.execute("select ?, id, notification_type, link_type, link_id, recipient_id, sender_id, is_read, created_at, read_at, data "
                      "from notifications_notification where id=?", (REQUEST, NOTIFICATION)).fetchall())
    con.close()


if __name__ == "__main__":
    main()
