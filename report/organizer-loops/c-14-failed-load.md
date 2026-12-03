# C-14: A failed load says so

Back to the [organizer loops board](board.md).

When the availability page could not load, it showed an empty profile form as if the provider had
none, so saving could create a second profile.

## Outcomes

- [x] 💻 code ran: a failed first load shows an error and no Save button · the profile, booking-rules and weekly-windows requests each failed in turn `verified`
- [x] 💻 code ran: no save can be sent from the error screen · no write request left the page, and the database copy held one profile for the account `verified`
- [x] 💻 code ran: "Try again" loads the profile without a page reload · "E2E Artist" came back each time, and a retry while still failing showed the error again `verified`

<a href="../../artifacts/results/does-a-failed-load-say-so/load-failed-1440.png"><img src="../../artifacts/results/does-a-failed-load-say-so/load-failed-1440.png" width="200" alt="The error screen with a Try again button"></a>

[Both pictures](../../artifacts/results/does-a-failed-load-say-so/README.md).
