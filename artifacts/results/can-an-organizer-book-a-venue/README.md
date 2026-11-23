# Can an organizer book a venue?

Yes. An organizer requests a venue for 200 guests from the calendar workspace, its manager accepts from their own login, and publishing creates one confirmed booking tied to the event. This is commit `40b6ec2` on `loop/organizer`, and it serves [row P-1](../../../report/organizer-loops/p-1-venue.md).

| File | What it shows |
|---|---|
| `1-organizer-picks-a-free-time.png` | The organizer's clicked hour and the popover, with 200 guests |
| `2-organizer-requests-the-venue.png` | The venue row reading Waiting for reply |
| `3-manager-sees-the-request.png` | The manager's own login, with the event, its time and 200 guests |
| `4-review-before-publishing.png` | The review saying the held venue becomes a booking |
| `5-venue-booked.png` | The published event with the venue reading Booked |
| `6-manager-sees-the-booking.png` | The manager's Bookings list naming each event |
| `7-manager-proposes-a-new-time.png` | The manager proposing 07:00 to 09:00 for R 6,500 |
| `8-organizer-sees-the-new-time.png` | The organizer's row stating that time and price before Accept |
| `9-new-time-booked.png` | The booking at the agreed time |

**What was checked**

| Outcome | Result |
|---|---|
| The manager accepts from their own login | passes in a browser with two separate logins, 3 of 3 runs |
| The accepted request creates one confirmed booking tied to the event | 1 booking, status confirmed, for that event |
| 200 guests can hold a slot of capacity 1 | the hold succeeds and the slot shows 1 unit reserved |
| A second organizer cannot hold a full slot | refused with a 409 |
| Publishing books an accepted new time | booked at the new time, and the declined time's slot stays at 0 reserved |
| Whole suites | Django 198 of 198, browser 90 passed and 2 skipped |

**How these were made**

Every run used the worktree's database copy, and the main database's checksum was the same before and after. The screens come from repeated runs on one copy, so the manager's lists show earlier test bookings. The manager's accept and new-time actions are real clicks on the existing provider dashboard.

**What this does not do yet**

Accepting a new time changes the venue's booked time and leaves the event's own time as it was, so an event at 18:00 can hold a venue agreed for 07:00. That gap is in the backlog. Artist and service provider rows arrive in rows P-2 and P-3.
