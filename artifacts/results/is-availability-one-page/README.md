# Is the availability page one page that still saves?

Yes, since commit `495d113`. The four steps are four cards in two columns at 1440 pixels and one
column at 390, and each card saves on its own. Row
[C-10](../../../report/organizer-loops/c-10-one-page-two-columns.md) on the organizer loops board.

**How these were made.** On 2026-12-03 the main checkout at `495d113` ran against a database copy at
`/tmp/attica-c10/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in with
the seeded test accounts.

## set-up-1440.png

`e2e-artist` on arrival, 1440 by 900: profile and booking rules on the left (320 pixels wide), the
week and blackout dates on the right (976 pixels). The page is 921 pixels tall, so it scrolls by 21.

## all-four-saved-1440.png

The same account after saving all four, full page: city to Soweto, notice to 48 hours, a Monday
09:00 to 17:00 window, and a blackout from 24 December 00:30 to 26 December 17:00. The database copy
held all four, the blackout as 22:30 on 23 December to 15:00 on 26 December in UTC.

## stacked-390.png

The same page at 390 pixels, full page: one column in the order profile, booking rules, week,
blackout, with no sideways scroll. The phone tab bar appears part way down because a full-page
capture draws the fixed bar once, at the height of the first screen.

## no-profile-yet-1440.png

`e2e-buyer`, who has no profile: "Create profile" is the one live button and the other three cards
say "Save your profile first".
