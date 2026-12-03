# Does one button save both the profile and the booking rules?

Yes, since commit `7f4cb2c`. "Save changes" in the header writes both, a new provider gets both from
one press, and a partial failure says which half was kept. Row
[C-13](../../../report/organizer-loops/c-13-one-save-button.md) on the organizer loops board.

**How these were made.** On 2026-12-03 the main checkout ran against a database copy at
`/tmp/attica-c13/db.sqlite3`, seeded with `seed_e2e`, under the app lock. Playwright signed in with
the seeded test accounts and forced the one failure by answering the request with a 500.

## saved-ready-1440.png

`e2e-artist` after saving with one weekly window, 1440 by 900: the green line under the header, and
the whole page fitting the window with no scroll.

## rules-refused-1440.png

`e2e-organizer`, who had no profile, with the booking-rules request forced to fail: "Your profile was
saved. Booking rules were not saved." and the server's message in the rules card.

## new-provider-saved-1440.png

`e2e-buyer` after one press: the profile and the booking rules were both created.

## top-390.png

The top of the page at 390 pixels: the readiness label and "Save changes" on one row.
