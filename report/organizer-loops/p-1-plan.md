# P-1 plan: an organizer books a venue, and its manager accepts

Back to [row P-1](p-1-venue.md).

This row is done when an organizer requests a venue from the calendar workspace, its manager accepts from their own login, and publishing creates one confirmed booking tied to the event, including for 200 guests and for a new time the organizer accepted. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

The screen follows ["What each P row needs from the design"](../../artifacts/notes/the-design-system/workspace-design/build-spec.md#what-each-p-row-needs-from-the-design) at canvas version `1795413973-2187`. The owner's decision on capacity is in [the decisions for these loops](../../artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md): a booking uses 1 unit of a slot's capacity, and the guest count is stored separately.

## What is broken today

| What an organizer meets at commit `53d368f` | Where |
|---|---|
| A request for 200 guests cannot hold a slot of capacity 1, because capacity counts guests | `_assert_slot_capacity`, `backend/main/scheduling/services.py:359` |
| Accepting a provider's new time on a draft keeps the old time, so publishing books the time the provider declined | `accept_counter`, `services.py:1153`, and `finalize_draft_bookings`, `services.py:1889` |
| Cancelling a booking made before its slots existed subtracts from a slot holding 0, which the database refuses | `_release_capacity`, `services.py:416` |
| The calendar workspace has no venue rows | `frontend/src/components/workspace/EventPanel.jsx` |

## The pieces

1. **Make capacity count bookings.** A failing test comes first: 200 guests hold a slot of capacity 1, a second organizer is refused, and letting go frees the slot. Every reserve, release and capacity check then uses 1 unit per booking, and a release never takes a slot below 0.
2. **Book the accepted new time.** A failing test comes first. `accept_counter` copies `counter_start_at` and `counter_end_at` onto a draft's request, so the hold and the booking use the agreed time.
3. **Add the venue rows to Where.** Listed venues come from `GET /api/scheduling/resources/`. Request sends the real guest count and the event's window, statuses come from `GET /api/scheduling/requests/?event_draft_id=<id>`, and a pending request can be withdrawn. Requesting a venue fills an empty address and province from it. A typed address stays, and the venue's row offers Use this address, which sets both.
4. **Handle each reply on the row.** A new-time row states the proposed time and price before Accept and Reject. An accepted row offers Hold slot, Hold all makes one checkout session per request, and Let go frees only its own row. A held provider requiring a deposit reads "Held, deposit needed".
5. **Show the venue in the review and after publish.** The review states what will and will not be booked. After publishing, rows read from `GET /api/scheduling/requests/?event=<id>`, and nothing reads as booked before the server commits it.
6. **Prove it with two logins.** A browser test runs the organizer and the venue manager in separate sessions, checks one confirmed booking tied to the event, covers 200 guests and an accepted new time, takes the screenshots and closes the row under the shared rules.

## Facts this row starts from

**No slot holds capacity in guest units.** On the main database, 0 of 3,978 slots have any capacity reserved, so changing the unit needs no data change. No migration is expected.

**One old booking has no reserved capacity.** A confirmed booking for 200 guests exists on the main database with every slot at 0 reserved, which is why a release must stop at 0.

## Still open

Whether the manager's existing request screen handles every reply this flow needs is checked in piece 4.
