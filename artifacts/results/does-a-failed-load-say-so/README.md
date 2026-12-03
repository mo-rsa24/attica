# Does a failed load of the availability page say so?

Yes, since commit `41096c2`. The page shows an error with a retry instead of an empty form, so
nothing can be saved over a profile it never read. Row
[C-14](../../../report/organizer-loops/c-14-failed-load.md) on the organizer loops board.

**How these were made.** On 2026-12-03 the main checkout ran against a database copy at
`/tmp/attica-c14/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in as
`e2e-artist` and made one request fail at a time: the profile and booking-rules requests with a 500,
and the weekly-windows request by dropping it.

## load-failed-1440.png

The profile request failed, 1440 by 900: the message and "Try again", centred, with no scroll and no
Save button.

## load-failed-390.png

The same state at 390 pixels, above the phone tab bar.
