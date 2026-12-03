# C-16: A save still works after the sign-in token expires

Back to the [organizer loops board](board.md).

The availability page sent the stored access token and never renewed it, so after 30 minutes on the
page every save failed.

## Outcomes

- [x] 💻 code ran: with an expired token, Save changes succeeds without a reload · 401, a renewal, then 200 for the profile and the booking rules `verified`
- [x] 💻 code ran: adding a window after expiry works the same way · 201 after one renewal `verified`
- [x] 💻 code ran: a refused renewal keeps the typed values · "Your sign-in ended" is shown, and the user stays on the page `verified`

<a href="../../artifacts/results/does-a-save-survive-an-expired-sign-in/sign-in-ended-1440.png"><img src="../../artifacts/results/does-a-save-survive-an-expired-sign-in/sign-in-ended-1440.png" width="200" alt="The sign-in ended message above the kept profile fields"></a>

[The requests and all four pictures](../../artifacts/results/does-a-save-survive-an-expired-sign-in/README.md).

## What this does not cover

- After "Your sign-in ended" the page offers no way to sign in again without leaving it, so unsaved changes have to be typed again. `read in code`
- Other pages that call the server with a plain request were not changed. `read in code`
