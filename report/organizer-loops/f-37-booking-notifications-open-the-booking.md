# F-37: Booking notifications open the booking

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: a notification about a confirmed booking opens that booking even when a booking request has the same number, proved by a test that fails before the change · commit `f36c531`, `scheduling/test_booking_notification_links.py`: 5 of its 8 tests fail on the code before the commit, and all 8 pass after `verified`
