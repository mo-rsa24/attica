# Does the week show each window under its day?

Yes, since commits `eba1eea` and `78fb3b2`. The week is seven day columns, a window sits under its
day with a Remove button, and a refused delete leaves it there. Row
[C-11](../../../report/organizer-loops/c-11-week-as-day-columns.md) on the organizer loops board.

**How these were made.** On 2026-12-03 the main checkout ran against a database copy at
`/tmp/attica-c11/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in as
`e2e-artist` and added Monday 09:00 to 17:00, Friday 18:00 to 23:00 and Saturday 14:00 to 23:00.

## week-1440.png

1440 by 900 after a reload: seven columns in one row, 128 pixels wide each, three with a window and
four marked "Closed".

## refused-remove-1440.png

The same page after Playwright answered a delete of the Friday window with a 500: the window stays
and the card says "Could not remove this window."

## page-390.png

The whole page at 390 pixels: two day boxes per row, each as tall as its content, and no sideways
scroll. The phone tab bar appears part way down because a full-page capture draws the fixed bar once.
