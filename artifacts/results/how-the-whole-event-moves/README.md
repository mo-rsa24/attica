# How the whole event moves

An event, its booking requests, their holds, its bookings and its tickets can make 50 state changes
between them. On a copy of the dev database, 21 work, 14 do the wrong thing, and 15 have no code,
screen or scheduled process behind them.

| Record | Works | Broken | Missing | Picture |
|---|---|---|---|---|
| Event | 3 | 2 | 2 | [event states](event-states.png) |
| Booking request | 8 | 3 | 6 | [booking request states](request-states.png) |
| Hold | 4 | 1 | 1 | [hold states](hold-states.png) |
| Booking | 6 | 1 | 5 | [booking states](booking-states.png) |
| Ticket | 0 | 7 | 1 | [ticket states](ticket-states.png) |

[The transition table](transitions.md) has one row per change, with its `file:line` and what the run
showed.

## The whole event, one lane per party

<a href="whole-event-swimlane.png"><img src="whole-event-swimlane.png" width="200" alt="Swimlane of 16 numbered steps across the organizer, venue, artist, service provider, ticket buyer and an unattended lane"></a>

**What it shows.** One event can run from draft to confirmed bookings only if the organizer starts the
optional hold. The review screen labels every accepted request Confirmed either way. The path to a
ticket stops at step 15, because the Buy Tickets button has no click handler.

[The step table](swimlane.md) gives each numbered box its party, code and result.

## Your three decisions beside today

<a href="decisions-today-and-target.png"><img src="decisions-today-and-target.png" width="200" alt="Today's five booking tables, capacity check and role checks on the left, the three decisions on the right"></a>

**What it shows.** Scheduling is the one booking path. The chat, artist, location and `vendors.Booking`
versions are retired, so new work adds nothing to them, and their rows and APIs stay for now. A slot
counts bookings at once, with guests kept separate, and `roles` is the one role system. The main
checkout at commit `e86185c` does not do this yet.

## The failed hold, on screen

<a href="failed-hold-1-review-says-confirmed.png"><img src="failed-hold-1-review-says-confirmed.png" width="200" alt="The Ready to publish popup listing the artist under Confirmed although the hold was refused"></a>
<a href="failed-hold-2-after-publish.png"><img src="failed-hold-2-after-publish.png" width="200" alt="The review page after publish, badged Published and Live, with no warning"></a>

**What it shows.** A 200-guest request was accepted and its hold was refused. The popup still lists the
artist as Confirmed. Publish returned HTTP 200 and the page went Published with no warning. The database
then held 0 bookings for that request, and a new hold was refused. [The run's record](failed-hold-screen.json)
holds each result.

## The event

<a href="event-states.png"><img src="event-states.png" width="200" alt="Event states from draft to published, with deletion and the missing cancelled state marked"></a>

**What it shows.** Publishing works. Deleting a published event also deletes its confirmed booking and
paid ticket, and an event has no cancelled state.

## The booking request

<a href="request-states.png"><img src="request-states.png" width="200" alt="Booking request states, with the stuck approved state marked in red"></a>

**What it shows.** An approved request that reaches publish without a live hold stays `approved` with
no booking and no draft. A later hold returns HTTP 400, so nothing can move it again.

## The hold

<a href="hold-states.png"><img src="hold-states.png" width="200" alt="Hold states from active to finalized, released or expired, with the run-out state marked"></a>

**What it shows.** A hold that runs out keeps its slot reserved until someone runs
`expire_checkout_holds` by hand, because nothing runs that command on a schedule.

## The booking

<a href="booking-states.png"><img src="booking-states.png" width="200" alt="Booking states with confirmed at the centre and five states no code writes"></a>

**What it shows.** Bookings use three of their eight states: `confirmed`, `cancelled` and `completed`.
No code writes the other five. A provider can mark a booking completed 29 days before it starts.

## The ticket

<a href="ticket-states.png"><img src="ticket-states.png" width="200" alt="Ticket states with buyer-controlled paid status and reassignment marked in red"></a>

**What it shows.** No screen creates a ticket. Through the API, a buyer can mark their own ticket paid
with no payment and move it to another account.

## Request 39, row by row

<a href="request-39-through-the-database.png"><img src="request-39-through-the-database.png" width="200" alt="Cards of the real database rows for booking request 39, with an empty booking card and the writes a working hold and publish would have made marked as missing"></a>

**What it shows.** Request 39 asked for 200 guests on an artist listing whose slot has capacity 1. The
listing owner accepted it, the hold was refused, and the review popup still listed it as Confirmed.
Publish created event 49, answered HTTP 200 and took the request off its draft, and `scheduling_booking`
has no row for it. The picture has the 13 rows that were written, the 4 moments that left no row, and
the 11 writes a working hold and publish would have made.

**What the rows add.** The organizer's notification 57 has the type `booking_confirmed` although no
booking exists. The owner's notification 56 has the link type `booking` and carries the request's id, which is what
its target page at `/bookings/39` expects.
The refused hold left no conflict incident, because the code writes it inside the transaction the error
undoes (read from the code and not run). Event 49 is dated 2026-11-22, the day of publish, while the
request asks for 2026-11-24, because this test draft held no date.

**To redraw it.** The first command reads the database copy at `/tmp/attica-loop-arch/record/db.sqlite3`
and stops if its checksum differs or a row or code line no longer matches the picture. The CSV files
hold the rows, so the second command alone redraws the picture when that copy is gone.

```bash
cd /home/molef/Work/attica/artifacts/results/how-the-whole-event-moves
/home/molef/miniconda3/bin/python -I request-39-read.py
/home/molef/miniconda3/bin/python -I ~/.claude/skills/hld-diagram/scripts/draw_record.py request-39-through-the-database.json --id 39 --out request-39-through-the-database.png
```

## The stranded publish, before and after the bug fixes

<a href="publish-before-after.png"><img src="publish-before-after.png" width="200" alt="Main on the left leaves both requests stuck with 0 bookings. The bug branch on the right recovers the 1-guest request and still refuses the 200-guest one."></a>

**What it shows.** Both versions ran the same steps through the API on the same database. With 1 guest,
main leaves the request stuck, and the `loop/bugs` code lets the organizer hold it again and publish it
into 1 booking. With 200 guests, `loop/bugs` keeps the request on its draft, and the hold is still
refused with HTTP 409 because capacity counts guests until row P-1 changes it.

| Measured after each step | 1 guest on main | 1 guest on `loop/bugs` | 200 guests on main | 200 guests on `loop/bugs` |
|---|---|---|---|---|
| First publish | HTTP 200, skipped | HTTP 200, skipped | HTTP 200, skipped | HTTP 200, skipped |
| Request still on its draft | no | yes | no | yes |
| Hold again | HTTP 400 | HTTP 201 | HTTP 400 | HTTP 409 |
| Bookings after the second publish | 0 | 1 | 0 | 0 |
| Slot reserved, of 1 | 0 | 1 | 0 | 0 |

**How it was made.** `publish-before-after.py` ran each case twice on commits `e86185c` and `ae9e672`,
exported to `/tmp/attica-loop-arch/before-after/`, with the database from `e86185c`. Each version's two
runs matched, and [the results](publish-before-after-results.json) hold every value. The review popup
and publish screens are the same in both commits, so neither version warns the organizer. Rows F-15 and
F-17 cover that.

## What each loop branch changes

<a href="what-each-branch-changes.png"><img src="what-each-branch-changes.png" width="200" alt="Grid of the state changes broken on main, with the result on each loop branch"></a>

**What it shows.** The state pictures stay drawn from commit `e86185c`. [The branch comparison](what-each-branch-changes.md)
runs the same 50 state changes on each loop branch's committed code and lists what moved.

```bash
~/.claude/venvs/figures/bin/python /home/molef/Work/attica/artifacts/results/how-the-whole-event-moves/check-branches.py
```

## What is not built yet

<a href="what-is-not-built-yet.png"><img src="what-is-not-built-yet.png" width="200" alt="The 12 state changes not built on loop/organizer at 0572660: 4 real users will hit, 2 that leave no user stuck, and 6 statuses no code writes"></a>

**What it shows.** The 12 state changes marked missing on `loop/organizer` at `0572660`, grouped by whether
a real user would run into them.

## What clears itself when no worker runs

**What it shows.** [The expiry probe](probe-expiry.py) ran on `loop/organizer` at `0572660` with no worker
or command running, and [its output](probe-expiry-output.txt) has the four lines. A lapsed hold stays
active until the next availability search, which expires it and frees its slot. A pending request and a
countered request both stay as they are past their expiry.

## How it was made

**The run.** `prove-every-transition.py` drove each change through the real HTTP endpoints on a copy of
`backend/main/db.sqlite3` at `/tmp/attica-loop-arch/moves/`, at commit `e86185c`. Each scenario ran in
a transaction that was rolled back. Two runs gave the same 50 results, and the real database's
checksum was the same before and after.

**The accept test.** [The real accept test](../can-a-provider-accept-a-booking/README.md) was run again
on its own copy, and its 6 results matched the recorded file exactly.

**What each result means.** `works` means the code ran, ended in the right state, and a frontend file
calls it. `BROKEN` means the code ran and did the wrong thing. `missing` means no code writes the
state, or the code works and no screen or scheduled process calls it.

<details>
<summary>What this run cannot tell you</summary>

The run called the API and did not click through the screens. "A screen calls it" means a file under
`frontend/src` outside `src/api/` names that call, which does not prove the button appears or works.
On the swimlane, steps 2, 14 and 15 are read from the frontend code and were not driven in a browser. Step 1 rests on the five measured wizard runs in row F-7. Time passing was simulated by moving the stored expiry into the past. Instant-mode scenarios set that
listing's policy on the database copy. Admin-site writes are outside this table.

</details>

## To show the failed hold again

```bash
bash /home/molef/Work/attica/artifacts/results/how-the-whole-event-moves/run-failed-hold-on-screen.sh
```

It runs the main checkout's code on a fresh copy of the committed database and holds the shared app
lock while the app runs.

## To redraw

```bash
cd /home/molef/Work/attica/backend/main
mkdir -p /tmp/attica-loop-arch/moves && cp db.sqlite3 /tmp/attica-loop-arch/moves/db.sqlite3
ARCH_DB=/tmp/attica-loop-arch/moves/db.sqlite3 PYTHONPATH="/tmp/attica-loop-arch:." \
  DJANGO_SETTINGS_MODULE=loop_settings /home/molef/lobola/bin/python \
  ../../artifacts/results/how-the-whole-event-moves/prove-every-transition.py \
  ../../artifacts/results/how-the-whole-event-moves/transitions.json
cd ../../artifacts/results/how-the-whole-event-moves
python3 -I draw-state-machines.py
~/.claude/venvs/figures/bin/python draw-swimlane.py
python3 -I ~/.claude/skills/drip/scripts/mermaid_png.py decisions-today-and-target.mmd decisions-today-and-target.png
for m in event request hold booking ticket; do
  python3 -I ~/.claude/skills/drip/scripts/mermaid_png.py $m-states.mmd $m-states.png
done
```

`/tmp/attica-loop-arch/loop_settings.py` points Django at `ARCH_DB` and replaces Redis with in-memory
settings.
