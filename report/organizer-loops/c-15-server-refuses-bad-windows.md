# C-15: The server refuses bad weekly windows

Back to the [organizer loops board](board.md).

The server saved a weekly window that ended before it started, and one that overlapped another.
Only the availability page checked, so a second tab or a direct request got through.

## Outcomes

- [x] ✅ check passed: both are refused with 400 · "The window must end after it starts." and "This overlaps a window you already have on that day."; windows that only touch are saved `verified`
- [x] ✅ check passed: the scheduling tests pass with the new ones · 109 tests, OK `verified`
- [x] 💻 code ran: the page shows the server's sentence · a stale tab added an overlapping window and read the refusal at 1440 and 390 wide `verified`

<a href="../../artifacts/results/does-the-server-refuse-a-bad-window/refused-1440.png"><img src="../../artifacts/results/does-the-server-refuse-a-bad-window/refused-1440.png" width="200" alt="The overlap refusal above the weekly grid"></a>

[Both pictures](../../artifacts/results/does-the-server-refuse-a-bad-window/README.md).

## What the check does not cover

- Two windows saved under different timezones are not compared. `read in code`
- Two requests arriving at the same moment can both pass, since the database has no constraint. `read in code`
- A refused stale tab keeps showing the old week until it is reloaded. `verified`
