# How does one loop tick move a board row?

A looping session takes a row from the board, builds it, proves it, waits for the owner's yes and only then commits it. This card follows one real row, F-2 ("Browser tests really log in"), through those stages. At the read on 2026-11-22 at 15:07:20 (UTC+2), F-2 is `doing` and sits at stage 3 of 10.

## What is in here

One picture, the file of values it was drawn from, and the script that draws it.

## The picture

### board-row-state-vs-tick-step__f-2

![F-2 through the ten stages of one loop tick, with stages 1 to 3 solid and stages 4 to 10 dashed](board-row-state-vs-tick-step__f-2.png)

**What it shows**

Ten cards in reading order, one per stage of the tick in the "One tick" section of the [rules every loop shares](../../notes/progress/prompts/shared-rules.md). Solid cards have happened. Dashed cards carry the label "not happened yet". Start at the blue card marked "F-2 IS HERE": its three code lines show the test writing `authTokens` at commit `17fb238`, the worktree now writing `tokens`, and the app reading `tokens`.

**How we got this image**

A script reads the files and draws the picture with matplotlib, in the layout of the skill's record mode. It reads F-2 and its questions from the [live board](../../notes/progress/board.json), the worktree `/home/molef/Work/attica-loop-bugs` through read-only git commands, the two lines holding the login key, and the ticks on [F-2's outcome page](../../../report/organizer-loops/f-2-browser-tests-log-in.md). The values from the drawn read are in `board-row-state-vs-tick-step__f-2.json`. To draw the current state, run this from this folder:

```bash
PYTHONDONTWRITEBYTECODE=1 ~/miniconda3/bin/python -I board-row-state-vs-tick-step__f-2.py --out board-row-state-vs-tick-step__f-2.png
```

**What it lets you say**

At 18:28, F-2 was `done`, finished at 18:16:15 with commit `201ec9a`, which changes 2 files with 49 lines added and 6 removed. Line 27 of the test file writes the key the app reads. F-2's page still showed 0 of its 3 outcomes ticked, so stage 9 is drawn as not happened.

**What it cannot say**

The picture is one moment of a row that Loop 1 is still changing, so it goes stale as soon as the loop moves on.

Matching keys do not show that login works. No test was run for this picture, and no test result is drawn.

The `todo` on stage 1 comes from the board's rule that only a `todo` row can be ready. The board keeps no history of a row's earlier states, so that value was not read from a record.

Stage 4 can only be drawn as real once a question holds F-2, because the board has no field recording that a proof was checked. A proof the loop has checked but not yet filed still shows as "not happened yet".

The commit holds more than the key fix. It also adds the new login test, updates the runbook, and makes the autosave test require the exact name in `name` or `eventName`, at the owner's word. The picture shows only the key lines.

**Where it came from and what judged it**

The stages come from the shared loop rules, and the `set` behaviour from `scripts/progress_board.py` lines 109 to 140. No review file judges this picture.

**Where it is used.** [Row F-1's page](../../../report/organizer-loops/f-1-loop-system.md) shows it as the picture of a loop claiming and proving a row.
