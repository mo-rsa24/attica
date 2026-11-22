# Execute walk: route step 1, the shared board

**Plan:** [route step 1](../../../plans/route-organizer-loops.md#1--build-the-board-and-rules-every-loop-shares)

**Position:** closed. Route step 2 (the bug loop) and step 3 (the architecture loop) are released.

## Stop point

**Bar:** after F-1 is done, `ready --owner` prints F-2, F-4, F-5 and F-6 for `bug`, A-1 for `arch`, and
nothing for `design`, `org` and `friction`. Met on the real board.

**Time box:** the route's estimate of 15 minutes of review and 20 minutes of AI work, inside the 22
November desk block. The session ran from 13:51 to about 15:05, South Africa time.

**Steps at the open:** 3 (depth full): the board, the shared rules, the five loop prompts.

## Ticks

| Piece | Evidence |
|---|---|
| The board | 19 steps and 17 blocks in `board.json`, with every event id matching the calendar table |
| The shared rules | the owner's "yes", 2026-11-22 |
| The five loop prompts | each byte-identical to its route step, with 8 of 8 sections |
| F-1 on the progress board | done, with the five ready lists passing |

## Decisions

| Decision | Options | Who chose | Why |
|---|---|---|---|
| Approve the shared rules | yes, change a rule, keep the guard | owner | "yes" |
| Lift the session isolation guard for this repo | lift it, run it by hand, stop | owner | "lift it" |
| Keep the calendar agent off | off, on after editing 17 events, change the agent | default the owner accepted with the rules | its fence refuses the 17 events, and it would move missed evening blocks |
| Reword F-1's calendar outcome | reword, keep | owner | "reword" |

## Still open

- F-1's page keeps one outcome open: a loop claiming, proving and finishing a row, met when the owner says yes to Loop 1's F-2.
- `blocks --todo` lists `block-1` for a tick on the calendar, which waits until the calendar agent is turned on.

## Leaving the session

Nothing is running from this walk.
