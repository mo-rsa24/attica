# How one booking request moves

These files follow one accepted booking request through Attica's database, to show what an accepted request leaves behind. The first product goal is one organizer booking a venue, an artist and a service provider, each accepting from their own login.

## Booking request 14 through the database

<a href="booking-request-14-through-the-database.png"><img src="booking-request-14-through-the-database.png" width="200" alt="Cards of the real database rows for booking request 14, with the writes a real accept makes marked as missing"></a>

**What it shows**

Booking request 14 (status `approved`, organizer 72, resource 3, event 37) and booking 1 (status `confirmed`) were written directly by the test-data command `seed_booking_workflow`. The request was never `pending` and no provider accepted it. The picture has one card per table holding a row for this record, a card of the ten writes a real accept makes, and a card of the other tables checked.

**What happened to the record, in order**

| Order | Time (UTC, 2026-02-28) | Table and row | State | Written by |
|---|---|---|---|---|
| 1 | 21:34:20.859589 | `events_event` 37 | `published` | `seed_booking_workflow.py:329` |
| 2 | 21:34:20.860181 | `scheduling_bookingrequest` 14 | `approved` | `seed_booking_workflow.py:365` |
| 3 | 21:34:20.861429 | `scheduling_booking` 1 | `confirmed` | `seed_booking_workflow.py:395` |
| 4 | 21:34:20.873734 | `notifications_notification` 10 | `booking_confirmed`, unread | `seed_booking_workflow.py:469` |
| 5 | 21:35:31.125735 | `notifications_notification` 10 | `booking_confirmed`, read | `notifications/models.py:66` |

Step 5 is inferred to be the single-notification read endpoint, because organizer 72's three notifications carry three different `read_at` times and the mark-all endpoint gives one time to all of them.

**How the seed command is established as the writer**

The event name, the request message, the resource owner and the organizer match the command's `confirmed` scenario. The request's start time equals the run's clock plus the scenario's 45 days and 18 hours, and its neighbouring requests 12 to 18 are that command's seven scenarios, written within 63 milliseconds.

**What is missing, and what that means**

Neither `scheduling_auditlog` nor `scheduling_outboxevent` holds a row for request 14 or booking 1. Their row counts equal their highest ids (32 each), so no rows were deleted from them. Across the whole database there are 2 approved requests and 2 bookings, all from this seed run, and no audit row with the action `request.approved`. The accept path in `approve_request` (`services.py:737`) has left no trace in this database.

Slot 236 holds a confirmed booking with `capacity_reserved` 0. Read from the code and not run, a real accept of this request would be refused at `services.py:358`, because it compares 200 attendees with a slot capacity of 1. This is the fault recorded as row 12 of the [contention and holds decisions](../../../plans/create-event-end-to-end/plans/contention-and-holds/decisions-taken-here.md).

**How it was made**

On 2026-11-22, `read-booking-request-14.py` read `backend/main/db.sqlite3` read-only into the five small CSV files here and checked every `file:line` reference against the code. `draw_record.py` from the `hld-diagram` skill then drew the PNG from the story spec `booking-request-14-through-the-database.json`, reading the rows from the database and those CSV files. The database checksum was the same before and after. People appear only as role and id.

To redraw it, run these from this folder:

```bash
/home/molef/miniconda3/bin/python -I read-booking-request-14.py
/home/molef/miniconda3/bin/python -I ~/.claude/skills/hld-diagram/scripts/draw_record.py booking-request-14-through-the-database.json --id 14 --out booking-request-14-through-the-database.png
```
