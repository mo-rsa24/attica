# Every state change, with its code and its result

Back to [how the whole event moves](README.md). One row per state change. `Code` is relative to
`backend/main/`, and `services.py` and `models.py` mean the ones in `scheduling/`.

| # | Record | Change | Who | Code | Result | What the run showed |
|---|---|---|---|---|---|---|
| 1 | Event | wizard draft → published | organizer | `events/views.py:503` | works | HTTP 200, draft published, event 49 published. |
| 2 | Event | published → published (publish again) | organizer | `events/views.py:514` | works | Second publish reused event: True, new events: 0. |
| 3 | Event | draft event → published (direct) | organizer | `events/views.py:61` | missing | HTTP 200, event published. No screen calls it. |
| 4 | Event | published → draft (ignored) | organizer | `events/serializer.py:87` | works | HTTP 200, status stays published. |
| 5 | Event | published → published with is_draft true | organizer | `events/serializer.py:69` | BROKEN | HTTP 200, status published with is_draft True. |
| 6 | Event | published → deleted | organizer | `tickets/models.py:6` | BROKEN | HTTP 204, event deleted with 1 confirmed booking and 1 paid ticket row, 0 rows left. |
| 7 | Event | published → cancelled | organizer | `events/models.py:47` | missing | The status field has two values, so an event cannot be cancelled. |
| 8 | Booking request | none → pending | organizer | `services.py:514` | works | Request pending, expires in 48 hours. |
| 9 | Booking request | pending → approved (draft path) | provider | `services.py:767` | works | HTTP 200, approved, booking made: False. |
| 10 | Booking request | pending → approved + booking (event path) | provider | `services.py:911` | works | HTTP 200, approved, booking confirmed, slot 1 of 1. |
| 11 | Booking request | pending → approved, 200 guests | provider | `services.py:358` | BROKEN | HTTP 409, stays pending: 200 guests compared with a slot capacity of 1. |
| 12 | Booking request | pending → declined | provider | `services.py:979` | works | HTTP 200, declined. |
| 13 | Booking request | pending → counter_proposed | provider | `services.py:1058` | works | HTTP 200, counter_proposed. |
| 14 | Booking request | counter_proposed → approved | organizer | `services.py:1145` | works | HTTP 200, approved. |
| 15 | Booking request | counter_proposed → declined | organizer | `services.py:1252` | works | HTTP 200, declined. |
| 16 | Booking request | pending → withdrawn | organizer | `services.py:2319` | missing | HTTP 200, withdrawn. No screen calls it. |
| 17 | Booking request | counter_proposed → withdrawn | organizer | `services.py:2319` | missing | HTTP 200, withdrawn. No screen calls it. |
| 18 | Booking request | pending → expired | nobody | `services.py:2670` | missing | Command run by hand, request expired. Nothing runs this command on a schedule. |
| 19 | Booking request | counter_proposed → expired | nobody | `services.py:2661` | missing | Past its expiry and the command ran: stays counter_proposed. |
| 20 | Booking request | approved, no booking → withdrawn | organizer | `services.py:2314` | missing | HTTP 400, stays approved: the organizer has no way to back out before publish. |
| 21 | Booking request | approved, hold refused → published with no booking | organizer | `services.py:1924` | BROKEN | Hold HTTP 409, publish HTTP 200, skipped True, request approved with no booking, retry HTTP 400, screens reading the summary: 0. |
| 22 | Booking request | none → draft | nobody | `models.py:302` | missing | No code writes BookingRequest.Status.DRAFT. |
| 23 | Hold | approved → active | organizer | `services.py:1284` | works | HTTP 201, session active, slot 1 of 1. |
| 24 | Hold | pending → active (instant mode) | provider | `services.py:764` | works | HTTP 200, session active, slot 1 of 1. |
| 25 | Hold | active → finalized | organizer | `services.py:1937` | works | Session finalized, booking confirmed, slot 1 of 1. |
| 26 | Hold | active → released | organizer | `services.py:1705` | works | HTTP 200, session released, slot 0 of 1. |
| 27 | Hold | active → expired | nobody | `services.py:1769` | missing | Command run by hand, session expired, slot 0 of 1. Nothing runs this command on a schedule. |
| 28 | Hold | active past its time → still active, slot still taken | nobody | `services.py:1901` | BROKEN | Hold ran out, publish ran: session active, booking made: False, slot 1 of 1 until the expiry command is run by hand, then 0 of 1. |
| 29 | Booking request | approved, no hold → published with no booking | organizer | `services.py:1924` | BROKEN | Publish HTTP 200, request approved with no booking, a later hold returns HTTP 400. |
| 30 | Booking request | pending at publish → approved + booking | provider | `services.py:1926` | works | Request moved to the event: True. Accept HTTP 200, booking confirmed, slot 1 of 1. |
| 31 | Booking | none → confirmed (at publish) | organizer | `services.py:685` | works | Booking confirmed at publish, slot 1 of 1. |
| 32 | Booking | none → confirmed (direct) | organizer | `scheduling/views.py:437` | works | HTTP 201, booking confirmed. |
| 33 | Booking | confirmed → cancelled | organizer or provider | `services.py:2111` | works | HTTP 200, cancelled, slot 0 of 1. |
| 34 | Booking | confirmed → cancelled, inside 24 hours (refused) | organizer | `scheduling/views.py:715` | works | HTTP 400, stays confirmed inside the 24-hour window. |
| 35 | Booking | confirmed → confirmed (rescheduled) | organizer or provider | `services.py:2213` | works | HTTP 200, confirmed, old slot 0 of 1, new slot 1 of 1. |
| 36 | Booking | confirmed → completed, before it happens | provider | `services.py:2277` | BROKEN | HTTP 200, completed while the booking starts in 29 days. |
| 37 | Booking | completed → cancelled (refused) | organizer | `services.py:2107` | works | HTTP 400, stays completed. |
| 38 | Booking | none → hold | nobody | `models.py:398` | missing | No code writes Booking.Status.HOLD. |
| 39 | Booking | confirmed → in_progress | nobody | `models.py:400` | missing | No code writes Booking.Status.IN_PROGRESS. |
| 40 | Booking | confirmed → reschedule_pending | nobody | `models.py:403` | missing | No code writes Booking.Status.RESCHEDULE_PENDING. |
| 41 | Booking | confirmed → disputed | nobody | `models.py:404` | missing | No code writes Booking.Status.DISPUTED. |
| 42 | Booking | confirmed → expired | nobody | `models.py:405` | missing | No code writes Booking.Status.EXPIRED. |
| 43 | Ticket | none → reserved | ticket buyer | `tickets/views.py:15` | missing | HTTP 201, ticket reserved. No screen calls it. |
| 44 | Ticket | none → reserved, buyer id left out | ticket buyer | `tickets/serializers.py:7` | BROKEN | HTTP 400 when the body leaves out the buyer id the server then overwrites. |
| 45 | Ticket | reserved → paid, no payment | ticket buyer | `tickets/serializers.py:7` | BROKEN | HTTP 200: the buyer set their own ticket to paid with no payment. |
| 46 | Ticket | none → paid, no payment | ticket buyer | `tickets/serializers.py:7` | BROKEN | HTTP 201, ticket created as paid. |
| 47 | Ticket | none → reserved on a draft event | ticket buyer | `tickets/views.py:14` | BROKEN | HTTP 201 for an event that is still a draft. |
| 48 | Ticket | none → reserved over the buyer limit | ticket buyer | `tickets/views.py:14` | BROKEN | HTTP 201 for 11 tickets with a limit of 10. |
| 49 | Ticket | reserved → moved to another account | ticket buyer | `tickets/serializers.py:7` | BROKEN | HTTP 200: the ticket's buyer changed to another account: True. |
| 50 | Ticket | none → list, not logged in | visitor | `tickets/views.py:6` | BROKEN | HTTP 500 for a visitor who is not logged in. |
