# Does the server refuse a bad weekly window?

Yes, since commit `7ada6a7`. A window that ends before it starts, or overlaps another on the same
day, is refused with 400 and a sentence the page shows. Row
[C-15](../../../report/organizer-loops/c-15-server-refuses-bad-windows.md) on the organizer loops
board.

**How it was made.** On 2026-12-03 the main checkout at `7ada6a7` ran against a database copy at
`/tmp/attica-c15/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in as
`e2e-artist` and opened `/provider-availability`. After the page loaded, two Sunday windows (09:00
to 12:00 and 12:00 to 13:00) were written through the API, standing in for a second tab. The first
tab, still showing every day as closed, then added Sunday 10:00 to 11:00, which got past the
browser's own check and was refused by the server. `verified`

## refused-1440.png

The refusal under "Weekly availability" at 1440 by 900. The grid reads "Closed" on Sunday because
this tab was loaded before the other windows were saved.

## refused-390.png

The same refusal at 390 by 844.
