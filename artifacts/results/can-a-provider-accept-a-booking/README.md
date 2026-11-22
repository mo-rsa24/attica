# Can a provider accept a booking?

Yes, for a request of 1 attendee. A request for 200 attendees is refused or silently dropped,
depending on which screen sent it.

## The real accept, run on 2026-11-22

**How it was made.** A throwaway copy of `backend/main/db.sqlite3` took six real requests through
the functions in `backend/main/scheduling/services.py`, with Redis replaced by in-memory settings.
Each provider accepted as the account that owns the listing. The real database's checksum was the
same before and after. [The script](run-accept-on-a-database-copy.py) holds the steps, and
[the results](accept-results.json) hold every step's outcome.

| Path | Listing | Attendees | What happened | Bookings made | Slot reserved |
|---|---|---|---|---|---|
| published event | venue | 1 | accepted | 1 | 1 of 1 |
| published event | venue | 200 | refused when the provider accepts | 0 | 0 of 1 |
| wizard draft | artist | 1 | accepted, held, booked at publish | 1 | 1 of 1 |
| wizard draft | artist | 200 | accepted, refused at the hold, publish raised no error | 0 | 0 of 1 |
| wizard draft | vendor | 1 | accepted, held, booked at publish | 1 | 1 of 1 |
| wizard draft | vendor | 200 | accepted, refused at the hold, publish raised no error | 0 | 0 of 1 |

## What this means

**The wizard avoids the refusal by always sending 1 attendee.**
`frontend/src/components/booking/ProviderCard.jsx:122` and `:145` hardcode `attendee_count: 1`, so a
provider asked to serve 200 guests is told 1.

**The other booking pages send the real number and hit the refusal.**
`frontend/src/BookArtistPage.jsx:118` and `frontend/src/pages/SchedulingPlannerPage.jsx:267` send the
count the organizer typed. Every one of the 2,602 slots has a capacity of 1, and
`_assert_slot_capacity` at `backend/main/scheduling/services.py:356` compares attendees with it.

**A failed hold can reach publish without a booking.** In both 200-attendee draft runs the provider
had accepted, the hold failed, and `finalize_draft_bookings` then finished with no error and no
booking. The publish response lists such requests under `booking_publish_summary`, and no file in
`frontend/src` reads that field, so the organizer is not told. This run called the function
directly and did not drive the screen.

**Bookable dates end on 2026-11-26.** The dev database holds 16 slots per day through that date and
none after it. `materialize_availability_slots` writes more, and nothing runs it on a schedule.
