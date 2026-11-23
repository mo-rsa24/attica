# F-38: Total Bookings leaves out dead requests

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: the organizer dashboard's Total Bookings card leaves out declined and withdrawn requests, reading 5 for test_organizer where F-26's build reads 7 · commit `c3c275a` `verified`
- [x] ✅ check passed: Pending Responses and Confirmed still read as F-26 built them · both read 2 for `test_organizer` `verified`
- [x] ✅ check passed: a browser test fails before the change and passes after it · `dashboard-totals.spec.ts` `stated`
