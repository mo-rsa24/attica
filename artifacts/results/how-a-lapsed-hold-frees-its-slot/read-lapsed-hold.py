#!/usr/bin/env python3
"""Turn lapsed-hold-record.json into the small tables the record picture draws.

Every row value comes from the JSON. The only typed text is the plain description of each write.
The script stops if the capture no longer holds what the picture says.
"""

import csv
import json
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = json.loads((HERE / "lapsed-hold-record.json").read_text())
CHANGES = DATA["changes_made_by_search"]
BEFORE = DATA["rows_before_search"]
IDS = DATA["ids"]
USERS = {IDS["organizer"]: "demo_organizer", IDS["rival"]: "demo_rival", IDS["provider"]: "demo_provider"}


def person(user_id):
    return f"{USERS[user_id]} ({user_id})"


def clock(text):
    """The time of day from a stored UTC timestamp, with its microseconds."""
    return text.split(" ")[1].split("+")[0]


def when(text):
    return datetime.fromisoformat(text)


def shown(value):
    if value is None:
        return "null"
    if isinstance(value, (dict, list)):
        return json.dumps(value)
    text = str(value)
    if len(text) > 20 and text[4] == "-" and "+" in text:
        return clock(text)
    return text


def write(name, columns, rows):
    with (HERE / name).open("w", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(columns)
        writer.writerows(rows)


def updated(table):
    rows = CHANGES[table]["updated"]
    assert len(rows) == 1 and not CHANGES[table]["inserted"], table
    return rows[0]


def inserted(table, count=1):
    rows = CHANGES[table]["inserted"]
    assert len(rows) == count and not CHANGES[table]["updated"], table
    return rows


slot = updated("scheduling_availabilityslot")
request = updated("scheduling_bookingrequest")
session = updated("scheduling_checkoutsession")
audit = inserted("scheduling_auditlog")[0]
outbox = inserted("scheduling_outboxevent")[0]
to_organizer, to_provider = inserted("notifications_notification", 2)

# The claims the picture makes, checked against the capture.
assert DATA["http_status"] == 200 and DATA["total_queries"] == 18
assert DATA["write_order"] == [
    "UPDATE scheduling_availabilityslot",
    "UPDATE scheduling_bookingrequest",
    "UPDATE scheduling_checkoutsession",
    "INSERT scheduling_auditlog",
    "INSERT scheduling_outboxevent",
    "INSERT notifications_notification",
    "INSERT notifications_notification",
]
assert slot["changed"] == {"capacity_reserved": {"from": 1, "to": 0}}
assert session["changed"]["status"] == {"from": "active", "to": "expired"}
assert audit["actor_id"] == IDS["organizer"] != IDS["rival"]
assert (to_organizer["recipient_id"], to_organizer["sender_id"]) == (IDS["organizer"], IDS["provider"])
assert (to_provider["recipient_id"], to_provider["sender_id"]) == (IDS["provider"], IDS["organizer"])
released = session["changed"]["released_at"]["to"]
assert released == request["changed"]["checkout_released_at"]["to"]
assert released == session["changed"]["hold_expires_at"]["to"]
assert released == request["changed"]["draft_hold_expires_at"]["to"]
ran_out = session["changed"]["hold_expires_at"]["from"]
assert ran_out not in json.dumps([audit, outbox, to_organizer, to_provider])

WHAT = [
    ("frees the slot", "scheduling_availabilityslot", slot["id"]),
    ("marks the request released", "scheduling_bookingrequest", request["id"]),
    ("ends the checkout hold", "scheduling_checkoutsession", session["id"]),
    ("records the expiry", "scheduling_auditlog", audit["id"]),
    ("queues the event", "scheduling_outboxevent", outbox["id"]),
    ("tells the organizer", "notifications_notification", to_organizer["id"]),
    ("tells the provider", "notifications_notification", to_provider["id"]),
]
write(
    "lapsed-hold-write-order.csv",
    ["record", "order", "statement", "table", "row", "what it does"],
    [
        [1, n, statement.split()[0], table, row, what]
        for n, (statement, (what, table, row)) in enumerate(zip(DATA["write_order"], WHAT), 1)
    ],
)


def after(moment):
    return f"+{(when(moment) - when(ran_out)).total_seconds():.3f} s"


write(
    "lapsed-hold-clock.csv",
    ["record", "moment", "time (UTC)", "after the hold ran out"],
    [
        [1, "hold ran out", clock(ran_out), "0"],
        [1, f"search by {USERS[IDS['rival']]} releases it", clock(released), after(released)],
        [1, f"{USERS[IDS['organizer']]} notified", clock(to_organizer["created_at"]), after(to_organizer["created_at"])],
        [1, f"{USERS[IDS['provider']]} notified", clock(to_provider["created_at"]), after(to_provider["created_at"])],
    ],
)


def moved(row, order):
    return [[1, field, shown(row["changed"][field]["from"]), shown(row["changed"][field]["to"])] for field in order]


slot_before = BEFORE["scheduling_availabilityslot"]
write(
    "lapsed-hold-slot.csv",
    ["record", "field", "before", "after"],
    moved(slot, ["capacity_reserved"])
    + [
        ["other", "capacity_total", shown(slot_before["capacity_total"]), "not changed"],
        ["other", "version", shown(slot_before["version"]), "not changed"],
        ["other", "updated_at", shown(slot_before["updated_at"]), "not changed"],
    ],
)
write(
    "lapsed-hold-request.csv",
    ["record", "field", "before", "after"],
    moved(request, ["checkout_released_at", "draft_hold_expires_at", "updated_at"]),
)
write(
    "lapsed-hold-session.csv",
    ["record", "field", "before", "after"],
    moved(session, ["status", "released_at", "hold_expires_at", "updated_at"]),
)
write(
    "lapsed-hold-audit.csv",
    ["record", "field", "before", "after"],
    [
        [0, "target", "(no row)", f"{audit['target_type']} {audit['target_id']}"],
        [0, "after_data", "(no row)", shown(audit["after_data"])],
        [1, "action", "(no row)", audit["action"]],
        [1, "actor_id", "(no row)", person(audit["actor_id"])],
    ],
)
write(
    "lapsed-hold-outbox.csv",
    ["record", "field", "before", "after"],
    [
        [1, "event_type", "(no row)", outbox["event_type"]],
        [1, "status", "(no row)", outbox["status"]],
        ["other", "aggregate", "(no row)", f"{outbox['aggregate_type']} {outbox['aggregate_id']}"],
        ["other", "attempts", "(no row)", shown(outbox["attempts"])],
    ],
)
write(
    "lapsed-hold-notifications.csv",
    ["record", "row", "recipient", "stored sender", "notification_type", "message", "created_at"],
    [
        [1, n["id"], person(n["recipient_id"]), person(n["sender_id"]), n["notification_type"], n["message"], clock(n["created_at"])]
        for n in (to_organizer, to_provider)
    ],
)
print("tables written; every check against the capture passed")
