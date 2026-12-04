# C-7: Blackout times keep local hours

Back to the [organizer loops board](board.md).

The blackout step sent wall-clock times with no offset, so a Johannesburg 09:00 started at 11:00.
Codex fixed it in `f74256e`: the page converts from the profile's timezone before sending, and shows
each blackout's date and time in that timezone.

## Outcomes

- [x] 💻 code ran: a Johannesburg provider blacks out 00:30 to 17:00, the API stores 22:30Z the day before to 15:00Z, and the list shows the typed local date and time · stored 2027-01-09 22:30 to 2027-01-10 15:00 UTC, in [the blackout hours evidence](../../artifacts/results/does-a-blackout-keep-local-hours/README.md) `verified`

<a href="../../artifacts/results/does-a-blackout-keep-local-hours/blackout-in-johannesburg-hours.png"><img src="../../artifacts/results/does-a-blackout-keep-local-hours/blackout-in-johannesburg-hours.png" width="200" alt="Step 4 listing a blackout from 00:30 to 17:00"></a>
