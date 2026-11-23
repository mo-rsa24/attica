# E-1 plan: one test proves the whole event

Back to [row E-1](e-1-whole-event-proof.md).

This row is done when one Playwright test takes a brand new organizer from sign-up to a published event with a venue, an artist and a caterer booked and a buyer's reserved ticket, and a database check prints that event, its three bookings and its one reserved ticket. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

## The pieces

1. **Sign up a new organizer.** The test registers through the real form, finishes onboarding and follows Create your first event.
2. **Create the event from the calendar.** The organizer picks a free time, names the event and enters 200 guests.
3. **Book all three providers.** The venue, artist and caterer each accept from their own login, and the organizer holds all three.
4. **Publish and reserve.** The organizer publishes, a buyer finds the event through the event search, reserves one ticket and sees it in My tickets, and the organizer sees "1 reserved".
5. **Check the database.** A read-only command prints the event's rows as JSON, and the test compares them with what it entered: one event, three confirmed bookings for 200 guests and one reserved ticket.
6. **Prove it and close the row.** The test passes on two runs in a row, the Django and browser suites pass, and the row closes under the shared rules.

## How the database check reads the right database

The check runs `python manage.py whole_event_check <event id>` with the settings named by `E2E_DB_CHECK_SETTINGS` and the import path in `E2E_DB_CHECK_PATH`. Without those two values the test skips, because the command would otherwise read the main database instead of the copy the app is running on.
