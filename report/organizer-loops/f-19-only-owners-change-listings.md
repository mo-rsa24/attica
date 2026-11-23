# F-19: only owners change vendors, services and vendor bookings

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: a logged-in user who does not own it gets 403 when changing or deleting a vendor, service, vendor post, vendor booking or vendor booking request, and the owner still can, proved by tests that fail before the change · commit `31161a6`, `vendors/tests.py`: 18 checks fail on the code before the commit, and all pass after `verified`
- [x] ✅ check passed: a request with no login to the vendor bookings list returns 401 · commit `31161a6`, `test_vendor_bookings_lists_need_a_login` `verified`

**Why this row exists:** on a database copy, a ticket buyer deleted another account's booking, service and vendor, and a request with no login read all 5 vendor bookings. [The vendor booking card](../../artifacts/results/what-still-uses-the-vendor-booking/README.md) has the record.
