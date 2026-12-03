# Does a save survive an expired sign-in?

Yes, since commit `ed921bc`. Before it, saving on the availability page after the access token
expired failed with "Given token not valid for any token type". Row
[C-16](../../../report/organizer-loops/c-16-save-after-expiry.md) on the organizer loops board.

**How it was made.** On 2026-12-03 the main checkout ran against a database copy at
`/tmp/attica-c16/db.sqlite3`, seeded with `seed_e2e`, with the access token lifetime cut from 30
minutes to 20 seconds in that run's settings only. Playwright signed in as `e2e-artist`, waited 25
seconds, then pressed the button. `verified`

## What the page sent

| Step | Requests after pressing |
|---|---|
| Save changes, before the fix | `PATCH resources/19/` 401, nothing else |
| Save changes, after the fix | `PATCH` 401, `POST token/refresh/` 200, `PATCH` 200, booking rules `PATCH` 200 |
| Add window, after the fix | `POST availability-rules/` 401, refresh 200, `POST` 201 |

## before-1440.png

The old code after pressing Save changes: the token error in the profile card.

## saved-1440.png

The same steps after the fix: "Saved. You are not bookable yet.", with the typed city kept.

## sign-in-ended-1440.png and sign-in-ended-390.png

The renewal refused (the browser answered the refresh request with 401 for this picture). The page
says the sign-in ended, keeps "Durban" in the city field and does not sign the user out.
