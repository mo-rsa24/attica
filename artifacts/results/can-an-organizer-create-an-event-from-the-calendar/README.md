# Can an organizer create an event from the calendar?

Yes. An organizer clicks a free hour, answers four questions, finishes one panel and publishes, at 390, 861, 1000, 1160 and 1280 px wide and by keyboard alone. This is commit `4f58152` on `loop/organizer`, and it serves [row O-3](../../../report/organizer-loops/o-3-create-event.md).

**Clicks to publish, required values only**

| Measure | Old wizard | Calendar workspace |
|---|---|---|
| Pages | 9 | 1, with a popover, a panel and a review |
| Clicks | 19 | 8 |
| Clicks if every field needed one | 19 | 11 |
| Answers | 6 | 6 |
| Seconds, median of 3 scripted runs | 4.44 | 0.42 |

The seconds are a floor, because a script never reads or hesitates. The workspace also requires expected guests and an end after the start, which the old wizard's required-only path skipped. Its 6 answers are the date and start time from the clicked hour, the name, guests, description, address and province. The numbers are in [the measure file](required-only-path-measure.json).

| File | What it shows |
|---|---|
| `desktop-popover.png` | The clicked hour and the filled four-field popover at 1280 px |
| `desktop-panel.png` | The panel beside the calendar, with When and guests already complete |
| `desktop-review.png` | The review with the ticket line and its Change button |
| `desktop-published.png` | The published event, green on the calendar with its guest page link |
| `phone-popover.png` | The popover as a bottom sheet at 390 px |
| `phone-review.png` | The review at 390 px |
| `phone-published.png` | The published event at 390 px |
| `tablet-1000.png` | The panel sliding over the calendar at 1000 px |

**What was checked**

| Check from the build spec | Result |
|---|---|
| Slot, popover, panel and publish at 1280 and 390 px | passes |
| Each of the six required values missing is refused by the server | 16 Django tests pass |
| The layout at 861, 1000 and 1160 px is opened and clicked | passes, after fixing a 2 px navbar overflow and a popover past the screen edge |
| The whole flow by keyboard alone | passes |
| A click straight after an action reaches its own button | passes at 1000 and 1280 px, and a double click creates one draft and publishes once |
| Nothing shows as confirmed before the server commits | passes, with the server's answer held back |
| Clicks and seconds against the old wizard | the table above |
| Whole suites | Django 176 of 176, browser 76 passed and 2 skipped |

**How these were made**

Every run used the worktree's database copy. The other events on the screens are left over from test runs on that copy. `frontend/tests/e2e/measure-workspace.spec.ts` counts with the rules of the [old wizard's friction measure](../how-much-friction-event-creation-has/README.md): one click per control, one per field and two per native select. It is a separate script from that measure, because that one drives the old wizard's routes. A field that already has focus needs no click, so the table shows the count both ways.

**What this does not do yet**

A published event cannot be edited in this panel, because the design has no republish step, and the old wizard still edits it. The map in Where is the design's placeholder tile, because the venue search returns no coordinates. Venue, artist and service provider rows arrive in rows P-1, P-2 and P-3.
