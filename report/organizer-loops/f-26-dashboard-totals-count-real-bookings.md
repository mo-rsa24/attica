# F-26: Dashboard totals count real bookings

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: the organizer dashboard's Pending Responses, Confirmed and Total Bookings cards count marketplace requests and bookings, which today read 0 for test_organizer while the page lists 2 awaiting and 2 confirmed · commit `daa519d`, `dashboard-totals.spec.ts`: `test_organizer` read 2 pending, 2 confirmed and 7 total, and F-38 then took the total to 5. Django passes 167 of 167 and the browser suite has 37 passed and 1 skipped at `c671ccf` `verified`
