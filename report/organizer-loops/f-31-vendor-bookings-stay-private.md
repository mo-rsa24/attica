# F-31: vendor bookings stay private

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: a logged-in user sees only vendor bookings and booking requests they made or that belong to a service they own, and an admin still sees all, proved by tests that fail before the change · commit `67584d8`, `vendors/tests.py`: 5 checks fail on the code before the commit, and all pass after. The ticket buyer who read 5 of 5 bookings and 3 of 3 requests on the database copy now reads 0 of each `verified`
