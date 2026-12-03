# Does the availability header say whether the provider can be booked?

Yes, since commit `a26785d`. The label and notice follow the saved name and weekly windows, and the
blackout list adds, removes and reports failures. Row
[C-12](../../../report/organizer-loops/c-12-readiness-label-and-blackouts.md) on the organizer loops
board.

**How these were made.** On 2026-12-03 the main checkout ran against a database copy at
`/tmp/attica-c12/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in as
`e2e-artist` (a profile and no windows) and as `e2e-buyer` (no profile). Failures were forced by
having Playwright answer the request with a 500.

## not-bookable-1440.png

`e2e-artist` before any window: "Not bookable yet", "Add a weekly window.", and an empty blackout
list.

## ready-refused-remove-1440.png

After adding a Monday window and two blackouts, with one delete forced to fail: "Ready for
organizers", both blackouts still listed, and "Could not remove this blackout."

## ready-1440.png

The same account after the second delete succeeded and the page reloaded: one blackout left.

## page-390.png

The whole page at 390 pixels, with no sideways scroll. The phone tab bar appears part way down
because a full-page capture draws the fixed bar once.
