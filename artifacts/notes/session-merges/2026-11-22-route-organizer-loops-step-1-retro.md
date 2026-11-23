# Retrospective: the shared board for Attica's organizer loops

Route step 1 built what the five loops share. The board, the rules and the five loop prompts are in
place, and finishing row F-1 released the bug loop and the architecture loop.

## 1. The board

**The request**

"Create the board", add "the 18 finish-line rows and row R-1", and add "the 17 desk blocks ... to
board.json with their event ids, so the calendar agent updates them and creates no duplicates."

**The problem**

The route named 19 steps and their dependencies, and no board existed. The board tool has no command
for calendar blocks, and all 17 events were already on Google Calendar.

**What was done**

`init` created the board and copied the tool into `scripts/`. Each row was added with its page's
outcomes as its proof. The 17 blocks were written once under the board's lock, with descriptions
copied from the live events. Block 17 covers route step 7, which has no board row, so it is marked
finished to stop the tool reading "no steps" as done and ticking it on the calendar. Blocks 2, 3 and 4
carry the rows their calendar events name: F-2 and F-4, F-5 and F-6, then F-3 and A-1.

**Where the results live**

- `artifacts/notes/progress/board.json`
- `scripts/progress_board.py`

<a href="../progress/map.png"><img src="../progress/map.png" width="200" alt="the progress map with every board step grouped by loop"></a>

**Before and after**

Before: no board. After: 19 steps, 17 blocks and 6 named sessions.

**What it depends on**

This chunk depends only on the route's table of settled facts.

## 2. The shared rules

**The request**

"Write artifacts/notes/progress/prompts/shared-rules.md, adapted to Attica", then "Stop and show the
user shared-rules.md before writing the five loop prompts."

**The problem**

Five sessions will share one app, one database file and one set of ports. A careless run could change
the committed database, clear 8 tracked test files or test the wrong checkout.

**What was done**

The rules adapt the PhD project's pattern. They give each code-writing loop its own worktree and
branch, a lock around the running app, a database copy and a commit rule that waits for the owner's
yes. The app recipe was run on a copy: the login endpoint answered 401 to a wrong password, a second
lock holder was refused, and the main database's checksum did not change.

**Where the results live**

- `artifacts/notes/progress/prompts/shared-rules.md`

**Before and after**

Before: no shared rules. After: one file, approved by the owner on 2026-11-22.

**What it depends on**

The rules name the board's owner codes and commands from chunk 1.

## 3. The five loop prompts and the release

**The request**

"Copy the prompts of route steps 2 to 6", then "Mark F-1 done only when every check under 'What to
hand back' passes."

**The problem**

The loops read their prompts from files, and Loops 1 and 2 start by themselves once F-1 is done, so
F-1 could not finish before the files were in place.

**What was done**

Each prompt was copied from its route step and compared with the source. The session's isolation guard
refused writes to the main checkout, so the owner chose to lift it for this repo. The six files were
then installed, the ready lists were checked on a copy, and F-1 was marked done.

**Where the results live**

- `artifacts/notes/progress/prompts/session-bugs.md`
- `artifacts/notes/progress/prompts/session-architecture.md`
- `artifacts/notes/progress/prompts/session-design.md`
- `artifacts/notes/progress/prompts/session-organizer.md`
- `artifacts/notes/progress/prompts/session-friction.md`

**Before and after**

| Loop | Ready before F-1 | Ready after F-1 |
|---|---|---|
| bug | nothing | F-2, F-4, F-5, F-6 |
| arch | nothing | A-1 |
| design | nothing | nothing |
| org | nothing | nothing |
| friction | nothing | nothing |

**What it depends on**

The release uses the board from chunk 1, and the prompts tell each loop to read the rules from chunk 2.

## The stop point

**Bar:** the five ready lists above, checked on the real board. Met.

**Time box:** the route estimated 15 minutes of review and 20 minutes of AI work. The session ran from
13:51 to about 15:05, South Africa time, including the wait for the owner's answers. The bar arrived
first. The way on is to let Loops 1 and 2 run.

## Decisions

| Decision | Options | Who chose | Why |
|---|---|---|---|
| Approve the shared rules | yes, change a rule, keep the guard | owner | "yes" |
| Lift the session isolation guard for this repo | lift it, run it by hand, stop | owner | "lift it" |
| Keep the calendar agent off | off, on after editing 17 events, change the agent | default the owner accepted with the rules | its fence refuses the 17 events, and it would move missed evening blocks |
| Reword F-1's calendar outcome | reword, keep | owner | "reword": the calendar holds 17 desk blocks and no per-loop blocks |

## Dead ends and not done

- **F-1's page keeps one outcome open.** A loop claiming, proving and finishing a row is met when the owner says yes to Loop 1's F-2.
- **The calendar agent is off.** `blocks --todo` lists `block-1` for a tick, and it stays listed until the agent is turned on.
- **No delivery log row.** `report/delivery-log.md` does not exist in this repo, and this step did not create it.
- **No Codex review was run on this retrospective.**

## The family table

| Session or job | What it did | State |
|---|---|---|
| `d08ed8d7` | this walk: route step 1 | closed |
| `e0506187` | Loop 1: Bugs | running, F-2 waits for the owner's yes |
| `80057208` | Loop 2: Architecture | running, claimed A-1 |
| `3ae8cf95` | Loop 3: Design | parked until the owner says `go` |
| `dadfd68e` | Loop 4: Organizer | parked until the owner says `go` |
| `61d8c70d` | Loop 5: Friction | parked until the owner says `go` |

---

## Validation log

Every backticked repository path in this file was checked on disk, and the step and block counts were
read from `artifacts/notes/progress/board.json`.
