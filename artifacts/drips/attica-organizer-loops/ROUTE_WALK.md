# Route walk: Attica organizer loops

The walk that builds the schedule of looping Claude Code sessions for Attica's event organizer
experience. Each round settles one decision. The route file is written once round 1's questions are
answered.

filing: tied

## Position

Round 6 of 6: checked and written. The [route](../../../plans/route-organizer-loops.md) holds 7 AI
steps and 5 manual steps, and `check_route.py` prints 4 of 4. The 17 evening blocks are on Google
Calendar, and the old wizard's baseline is saved: 9 screens, 29 clicks, 15 questions and
5.45 seconds.

## The reading

**Goal:** an event organizer brings the venue, artists, service providers and ticket buyers together
on Attica, through an interface that feels efficient and considered.

**Objective:** one browser test signs up a new organizer, who books a venue, an artist and a service
provider through the calendar-style flow. Each party accepts from their own login, the organizer
publishes, and a ticket buyer reserves a ticket. The Django suite passes 46 of 46.

**Expected outcome:** a route file, an outcome board, a progress map and calendar blocks, with one
looping session defined per area of work.

## What the disk holds

| Found | State on 2026-11-22 | What it changes |
|---|---|---|
| `plans/create-event-end-to-end/` | 8 sub-scopes with plan files, 642 open checkboxes, 0 ticked | the bug and architecture loops start from these plans |
| `plans/create-event-end-to-end/plans/fixing-create-event/plans/01-unblock-the-truth.md` | not started | first step of the bug loop |
| Django test suite | 46 tests, 2 red (1 failure, 1 error) | the bug loop's starting number |
| Known bugs 1, 2, 7 and 8 | still present in the code, read 2026-11-22 | none has been fixed |
| Known bugs 5 and 6 | they are the 2 red Django tests | none has been fixed |
| Known bugs 3 and 4 | not re-checked in this round | the bug loop confirms them first |
| Application code | 1 commit touching `backend/` or `frontend/` since 2026-08-29 | the plans still describe the code |
| `ai-engineering/calendar-view-by-harness-corridor` | 4 local plans, 0 of 14 tasks ticked | holds the Google Calendar style create flow design |
| `ai-engineering/agent-harness` | 17 plans, 0 of 33 tasks ticked | the calendar view is its plan 16, so it cannot carry the first loops |
| `/home/molef/PhD/concept-composition/scripts/progress_board.py` and its `shared-rules.md` | running three loops today | the loop mechanism to reuse |
| `~/.claude/agents/calendar-cadence.md` | writes titles with a `PhD:` prefix from the board | Attica's blocks supply their own title |
| Google Calendar, 22 Nov to 6 Dec | finance evenings 19:00 to 20:30, meals 13:30 to 14:00, PhD loop blocks | desk time has to be chosen around these |

## Decisions

| Round | Decision | Who chose | Why | Options not taken |
|---|---|---|---|---|
| 1 | First finish line: one organizer runs a whole event with all five parties | user | the organizer brings every other party, and the context folder's test for working says the same | every organizer screen first; loop system only; find the outcome together |
| 1 | Three standing loops plus one organizer loop at a time | user | organizer areas share navigation and design parts | two organizer loops; every area at once |
| 1 | Desk time is late evenings, 20:30 to 22:00 | user | fits around existing calendar blocks | weekday mornings; weekday lunch; weekends |
| 1 | Claude Code loops ship now, with the harness built alongside | user | product work does not wait on 17 harness plans | harness first; park the harness |
| 2 | The board's 20 rows, with a reserved first ticket and Stripe test payment planned once every finish-line row is green | user | proves all five parties without adding a payment build to the first finish line | Stripe test payment now; stop at publish |
| 3 | Reuse existing plans, and let each loop with no plan write 4 to 6 pieces when it starts | user | 7 of 17 finish-line rows already have a plan or design, and screen plans depend on designs not yet made | add the rows to the master plan first; a full plan tree for all 15 rows |
| 4 | Shared board, then bugs beside architecture, then design, then the organizer loop, then explain and route the next stretch | Claude, in the loop the user approved | each loop reads what the one before it leaves | run all loops one after another |
| 5 | 11 evening blocks, 22 November to 2 December, with no calendar event written | Claude, in the loop the user approved | the user chose 20:30 to 22:00 | none weighed |
| 6 | The route passes its 4 checks | check script | printed pass or miss | none |
| 6 | The three recommended decisions are taken | user | scheduling, capacity as bookings at once, and `roles` | take each separately |
| 6 | Measure the old wizard after F-2, and run a friction loop after E-1 | user | the old wizard cannot be measured once it is replaced | loop with no early measure; improve during the build |
