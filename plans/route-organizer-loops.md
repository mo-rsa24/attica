# 🎯 One organizer runs a whole event with every party on Attica
<!-- template: exempt. Reason: a skill-route runbook built to route-file-template, not a plan -->

> [!NOTE]
> **You will hold:** one whole event proved by one browser test across all five parties, built by
> named loops on one board · **Time:** about 10 h of your review and 29 h of AI work (estimates) ·
> **Stop point:** the E-1 test passes by 3 December, and the friction loop ends by 8 December · **Outcome board:**
> [the organizer loops board](../report/organizer-loops/board.md) · **Background:**
> [the references file](route-organizer-loops-references.md)

Built to: route-file-template v3

## Table of contents

- [Quick context: where you are](#quick-context-where-you-are)
- [What we know so far](#what-we-know-so-far)
- [What you will achieve](#what-you-will-achieve)
- [The route at a glance](#the-route-at-a-glance)
- [The two lanes](#the-two-lanes)
- [Schedule](#schedule)
- [Tasks](#tasks) (the AI runs these)
- [Instructions](#instructions) (you do these by hand)
- [Quizzes and feedback](#quizzes-and-feedback)
- [Next step](#next-step)

## Quick context: where you are

Navigation: 📋 [TOC](#table-of-contents) | [Next](#what-we-know-so-far) ➡️

**Goal:** an event organizer brings the venue, artists, service providers and ticket buyers together
on Attica, without leaving it, through an interface that feels efficient and considered.

**Objective (the whole chain):** one Playwright test signs up a new organizer, who books a venue, an
artist and a service provider through the calendar-style flow. Each party accepts from their own
login, the organizer publishes, and a ticket buyer reserves a ticket. The Django suite passes 46 of
46.

**Outcome (the whole chain):** the working whole-event journey, made measurably simpler by a friction loop, with its board, its architecture pictures
and a set of loops that carry on to tours, profile and posts. Stripe test payment is planned once
every finish-line row is green.

**Outcome board:** [the organizer loops board](../report/organizer-loops/board.md), one row per
outcome this route serves, per `~/.claude/OUTCOME_BOARD_FORMAT.md`.

**Background:** what was found on disk and why the route has this shape are in
[the references file](route-organizer-loops-references.md).

## What we know so far

Navigation: ⬅️ [Previous](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#what-you-will-achieve) ➡️

| Fact | Status | Shown by | Changes |
|---|---|---|---|
| Django passes 44 of 46 tests. The 2 red tests are asset upload and cross-organizer access | found | `python manage.py test`, 2026-11-22 | the bug loop's starting number |
| Browser tests store the login under `authTokens`, and the app reads `tokens` | found | `frontend/tests/e2e/create-event.spec.ts:27`, `frontend/src/AuthProvider.jsx:7` | no browser result counts until this is fixed |
| The organizer brings in the venue, artists, service providers and ticket buyers, so the first finish line covers all five parties | taken | your message and [the test for working](../context/purpose/03-what-working-means.md#the-test), 2026-11-22 | rows F-4, P-1 to P-4 and E-1 |
| 53 of 82 dev users hold no role. Role holders: 4 organizers, 22 artists, 2 service providers, 1 venue manager, 1 ticket buyer | found | dev database query, 2026-11-22 | row F-4 |
| The Buy Tickets and Select buttons have no click handler | found | `frontend/src/EventListingPage.jsx:120`, `:127` | row P-4 |
| Checkout simulates payment and only empties the cart | found | `backend/main/checkout/views.py:16-20` | row L-5 |
| The first ticket is reserved. Stripe test payment is planned once every finish-line row is green | taken | round 2 answer, 2026-11-22 | rows P-4, E-1 and L-5 |
| All five test accounts log in. The organizer dashboard fails on a 404, and the three provider dashboards return a 500 on a direct load | found | [the five-party browser check](../artifacts/results/can-each-party-reach-their-dashboard/README.md), run on a database copy, 2026-11-22 | rows F-3 and F-5 |
| The dev database's 2 bookings came from `seed_booking_workflow`, with no accept behind them | found | [one booking request followed through its tables](../artifacts/results/how-one-booking-request-moves/README.md), 2026-11-22 | row A-1 |
| A real accept works for 1 attendee. 200 attendees is refused at accept, or dropped at publish with no error. All 2,602 slots hold capacity 1 | found | [the real accept test on a database copy](../artifacts/results/can-a-provider-accept-a-booking/README.md), 2026-11-22 | rows A-1 and P-1 to P-3 |
| The wizard always sends 1 attendee, so providers are never told the real crowd size | found | `frontend/src/components/booking/ProviderCard.jsx:122`, `:145` | rows O-3 and P-1 to P-3 |
| At commit `e86185c`, the event, booking request, hold, booking and ticket can make 50 state changes: 21 work, 14 do the wrong thing and 15 have no code, screen or scheduled process behind them | found | [how the whole event moves](../artifacts/results/how-the-whole-event-moves/README.md), run through the API on a database copy, 2026-11-22 | rows A-1, F-8 to F-12, and P-1 to P-4 |
| At commit `e86185c`, the review popup labels an accepted request Confirmed after its hold was refused. Publish returns 200, the page shows Published with no warning, and the request has 0 bookings | found | [the failed hold on screen](../artifacts/results/how-the-whole-event-moves/README.md#the-failed-hold-on-screen), browser run on a database copy, 2026-11-22 | rows F-8 and P-1 |
| The high-level design does not yet show the five-party workflow. That update is owed until `artifacts/results/how-attica-actually-works/`, which holds another session's 12 uncommitted files, is committed | taken | your answer to board question 11, 2026-11-22 | row A-1's open outcome |
| Bookable dates reach 2027-02-20 for 16 of 18 listings after the owner approved the write. Blxckie and R1 have no availability rule, and nothing extends slots on a schedule yet | found | main database query, 2026-11-22 | rows F-6 and F-14 |
| The 18 evening blocks are on Google Calendar, 22 November to 9 December | taken | [the calendar blocks](../artifacts/drips/attica-organizer-loops/calendar-blocks.md), 2026-11-22 | step 1 and the schedule |
| The old wizard takes 9 screens, 29 clicks, 15 questions and 5.45 seconds of scripted time to publish. Only 6 questions are enforced, and that path takes 19 clicks and 4.44 seconds. Event details alone takes 12 clicks and 10 questions | found | [the old wizard's baseline](../artifacts/results/how-much-friction-event-creation-has/README.md), median of 5 runs at commit `0fc6dad`, 2026-11-22 | rows O-3 and R-1 |
| Playwright's default run clears `frontend/test-results`, which holds 8 tracked files | found | `git ls-files frontend/test-results`, 2026-11-22 | every loop that runs browser tests |
| The old wizard is measured before O-3 replaces it, and a friction loop follows E-1 | taken | round 6 answer, 2026-11-22 | rows F-7, O-3 and R-1 |
| Scheduling is the one booking version, slot capacity counts bookings at once with guests separate, and `roles` is the one role system | taken | [the three decisions](../artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md), 2026-11-22 | steps 2, 3 and 5 |
| The bug loop does F-4 straight after F-2, because F-4 releases the design loop and the organizer screens | taken | your answer, 2026-11-22 | step 2 and the schedule |
| F-8 and F-15 hold P-1, F-9 holds P-4, and F-11 and F-12 hold E-1, so the final test cannot pass with them broken | taken | your answer, 2026-11-22 | steps 2 and 5 |
| `vendors.Booking` is retired with the chat, artist and location versions. New work adds nothing to it, and its 5 rows and live API stay for now | taken | your answer, 2026-11-22 | steps 3 and 5 |
| Publishing requires event name, expected guests, an end after the start, description, province and address. The quick popover stays at 4 fields, and the review dialog names what is missing | taken | your answer, 2026-11-23 | rows D-3 and O-3 |
| Any login can delete another account's vendor, service or vendor booking, and vendor bookings are readable with no login. F-19 fixes this and holds P-1 | found | reproduced on a database copy, [the vendor booking card](../artifacts/results/what-still-uses-the-vendor-booking/README.md), 2026-11-22 | steps 2 and 5 |
| F-6, F-8, F-9 and F-10 stay done on the live board with their gaps named, and the outcome board keeps showing each open check. P-1 must prove the 200-guest hold that closes F-8 | taken | your answer, 2026-11-22 | steps 2 and 5 |
| A sign-up asking for the role `ADMIN` is accepted with that role. F-28 fixes this, and sign-up (O-1) cannot finish until it is done | found | reproduced on a database copy, 2026-11-22 | steps 2 and 5 |
| Bug rows are sorted by whether an organizer would hit them in one whole event. The bug loop's order is F-28, F-25, F-19, F-15, F-17, F-21, F-13, F-20, F-12, F-26. F-18, F-24, F-27 and F-29 wait for E-1 | taken | your answer, 2026-11-23 | steps 2 and 5 |
| The finish line is frozen. New bugs go to [the backlog](../artifacts/notes/progress/backlog.md), and only one that stops the whole event can join the board, with your yes | taken | your answer, 2026-11-23 | every loop |
| F-37 is required before P-1, because a booking notification opens the record with the booking's number and both bookings in the main database have a different request number. F-30, F-32, F-33, F-34, F-35, F-36 and F-39 stay in the backlog | taken | your answer, 2026-11-23 | steps 2 and 5 |
| No new plan tree. Rows reuse their existing plans, and rows with none write 4 to 6 pieces when their loop starts | taken | round 3 answer, 2026-11-22 | every step's prompt |
| Three standing loops run beside one organizer loop | taken | round 1 answer, 2026-11-22 | the board's owners and the schedule |
| Your desk time is late evenings, 20:30 to 22:00 | taken | round 1 answer, 2026-11-22 | the schedule |
| Claude Code loops ship the product while you build the harness alongside | taken | round 1 answer, 2026-11-22 | row L-4 |
| Event creation follows Google Calendar's pattern: slot, quick popover, More options, full editor | taken | your screenshots and round 1 answer | rows D-2 and O-3 |
| The board holds its steps and 18 desk blocks. Finishing F-1 releases F-2, F-4, F-5 and F-6 to the bug loop and A-1 to the architecture loop, and nothing to the other three | found | `progress_board.py ready` on a board copy, 2026-11-22 | steps 2 to 6 |
| The 17 calendar events end in `attica-block`, and `calendar-cadence` edits only events ending in `progress-board`, so the calendar agent stays off | found | Google Calendar read and `~/.claude/agents/calendar-cadence.md`, 2026-11-22 | the schedule |
| The board tool marks any desk block that passes unfinished for a move to between 06:00 and 21:00, including Friction Round 1 while R-1 is still running | found | `block_action` on a board copy, 2026-11-22 | the schedule |
| Playwright reuses a server already on port 5173, so every loop checks that the port is free while holding the app lock | found | `frontend/playwright.config.ts`, 2026-11-22 | every loop that runs browser tests |
| Background sessions in this repo may edit the main checkout, through `worktree.bgIsolation: none` in `.claude/settings.json` | taken | your `lift it`, 2026-11-22 | every loop |
| A new organizer signs up, finishes onboarding and signs back in on the design components. The event-type step is out of onboarding because nothing stores its answers | found | [the sign-up evidence card](../artifacts/results/can-a-new-organizer-sign-up/README.md), commit `970f84d`, 2026-11-23 | row O-1 |
| 50 of the 82 accounts on the main database have no profile row. New accounts get one in `RegisterAPIView`, after the save signals, because `create_vendor_profile` skips any account that already has a `profile` | found | main database query and [one organizer through four requests](../artifacts/results/can-a-new-organizer-sign-up/README.md#one-organizer-four-requestspng), 2026-11-23 | rows O-1 and F-30 |

## What you will achieve

Navigation: ⬅️ [Previous](#what-we-know-so-far) | 📋 [TOC](#table-of-contents) | [Next](#the-route-at-a-glance) ➡️

| Stage | Tier | You will have written | You will draw, from a small example | A worked example | Exercises | Quiz |
|---|---|---|---|---|---|---|
| 1 The loop system | gloss | nothing, you review the shared rules | one loop tick | one step moving from ready to done | none | none |
| 2 A truthful base | own | one regression test by hand | a request failing on `owner_id=undefined` | bug 1, from 404 to the dashboard | 2 of the fixes reproduced | 5 questions |
| 3 The whole event | own | one state machine by hand | one booking request across its states | request 14 against a real accept | trace 200 attendees through both paths | 8 questions |
| 4 The design | gloss | your paper drawing | the slot, popover and editor | one wizard field placed in the editor | none | none |
| 5 The whole event built | own | one Playwright check | the five parties' swimlane | one event, three bookings, one ticket | run it by hand as all five parties | 8 questions |
| 6 Friction removed | own | one friction measure | the old and new flow side by side | one removed step with its numbers | judge 2 or 3 versions per round | none |
| **Outcome** | | **one organizer's whole event, working and simpler** | | | | **the E-1 test passes and you can explain it without notes** |

## The route at a glance

Navigation: ⬅️ [Previous](#what-you-will-achieve) | 📋 [TOC](#table-of-contents) | [Next](#the-two-lanes) ➡️

▶ **Recommended:** `shared board → bugs ‖ architecture → design → organizer, one row at a time → friction loop → explain and route the next stretch` (proposed: no curated flow fits)

<details><summary>Alternatives</summary>

`shared board → bugs → architecture → design → organizer → friction loop`: better when you want to review only one running loop at a time.

</details>

**The chain, drawn:** <a href="../report/organizer-loops/chain-2026-11-22-step-0-part-1.png"><img src="../report/organizer-loops/chain-2026-11-22-step-0-part-1.png" width="200" alt="the first part of the route's steps, what each hands on, and where each stands"></a> <a href="../report/organizer-loops/chain-2026-11-22-step-0-part-2.png"><img src="../report/organizer-loops/chain-2026-11-22-step-0-part-2.png" width="200" alt="the rest of the route's steps, what each hands on, and where each stands"></a>
Steps 8 to 12 are drawn last and happen during the loops, at the evenings the schedule names.

**The build order, drawn:** <a href="../artifacts/drips/attica-organizer-loops/build-order.png"><img src="../artifacts/drips/attica-organizer-loops/build-order.png" width="140" alt="the finish-line rows, the friction loop and what each waits on"></a>

**The progress map and priority chart** are in `artifacts/notes/progress/`, and every loop keeps them current.

## The two lanes

Navigation: ⬅️ [Previous](#the-route-at-a-glance) | 📋 [TOC](#table-of-contents) | [Next](#schedule) ➡️

The loops keep building while you learn. Your lane meets each loop at its yes.

| Stage | The AI lane builds | Your lane learns | Quiz (built in the background) | Confidence bar | You rebuild | Compare on |
|---|---|---|---|---|---|---|
| 2 A truthful base | the fixes on `loop/bugs` | [the harness preflight](/home/molef/goal-setting/learning/ai-engineering/agent-harness/plans/00-preflight-attica-and-the-baseline.md) | `quiz-prep-pulse`, then the page | every needed question, and 80% of the rest (estimate) | one regression test | the same failing request |
| 3 The whole event | the state machines | [the booking-request transaction](/home/molef/goal-setting/learning/projects/attica/event-creation/plans/02-rebuild-from-scratch/plans/14-booking-request-transaction.md) | `quiz-prep-pulse`, then the page | same | one state machine | request 14 and the real accept |
| 4 The design | tokens and the clickable flow | [the calendar on its own](/home/molef/goal-setting/learning/ai-engineering/calendar-view-by-harness-corridor/plans/03-react-big-calendar-on-its-own.md) | none | your yes | your paper drawing | the clickable flow |
| 5 The whole event built | every organizer row | [the harness task contract](/home/molef/goal-setting/learning/ai-engineering/agent-harness/plans/01-the-task-contract-built.md) | `quiz-prep-pulse`, then the page | same | one Playwright check | one event run by test and by hand |
| 6 Friction removed | one simplification per round | [the interface craft journey](/home/molef/goal-setting/learning/projects/attica/interface-craft/SCAFFOLD.md) | none | your yes each round | your pick of each round's versions | the measured before and after |

## Schedule

Navigation: ⬅️ [Previous](#the-two-lanes) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

These are your desk blocks, 20:30 to 22:00, and all 17 are on Google Calendar, listed in
[the calendar blocks](../artifacts/drips/attica-organizer-loops/calendar-blocks.md). The loops work
between them. All durations are estimates.

| Block | Run | Checkpoint at the end of the block |
|---|---|---|
| Sun 22 Nov | step 1, then start steps 2 and 3 | board shows F-2, F-4, F-5, F-6 and A-1 ready, and two loops running |
| Mon 23 Nov | review F-2 and F-4 | browser tests log in, and all five parties reach their own dashboard |
| Tue 24 Nov | review F-5 and F-6 | provider dashboards survive a refresh, and dates extend past 26 November |
| Wed 25 Nov | review F-3 and A-1 | Django passes every test, and the state machines are approved |
| Thu 26 Nov | review F-11, F-12, F-15 and F-19 | the rows required before booking a venue and before the final test are approved |
| Fri 27 Nov | review the design foundation, and draw the flow on paper | tokens and components approved |
| Sat 28 Nov | try the clickable flow, merge bugs and design, start step 5 | D-2 has your written yes |
| Sun 29 Nov | review O-1 and O-2 | a new organizer reaches create event in at most 2 clicks |
| Mon 30 Nov | review O-3 | an event is created from the calendar |
| Tue 1 Dec | review P-1 and P-2 | venue and artist accepted from their own logins |
| Wed 2 Dec | review P-3 and P-4 | service provider accepted, and a ticket reserved |
| Thu 3 Dec | review E-1, then start step 6 | the whole-event test passes, and the ranked friction list exists |
| Fri 4 Dec | friction round 1 | one simpler version picked, built and measured |
| Sat 5 Dec | friction round 2 | the second round kept or set aside |
| Sun 6 Dec | friction round 3 | the third round kept or set aside |
| Mon 7 Dec | friction round 4 | the fourth round kept or set aside |
| Tue 8 Dec | friction round 5, or stop early | the stop rule is met |
| Wed 9 Dec | step 7 | you explain the event, and the next route is written |

**Totals (estimates):** your time is about 11 hours of review inside 27 hours of booked evenings,
which leaves room for your learning lane. AI time is about 33 hours, nearly all of it between your
blocks. The first stop point is row E-1 passing by 3 December, and the second is the friction loop's
stop rule by 8 December. If a block misses its checkpoint, the
next block finishes it first and the later blocks move one evening.

## Tasks

*For the AI to run. Steps 1 to 6 each have a named background session, listed by `claude agents`
and in Claude Code's session list. Loops 1 and 2 start by themselves once row F-1 is done. Loops 3,
4 and 5 stay parked until you open them and say `go`. Step 1 copies each loop's prompt into its
session file.*

Navigation: ⬅️ [Previous](#schedule) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

### 1. 🔧 Build the board and rules every loop shares

You ~15 min · AI ~20 min · Sonnet, medium · moves: the loop system

**Objective:** 19 steps on one board, released to the right loop in dependency order.
**Outcome:** `artifacts/notes/progress/board.json`, the shared rules and five loop prompts.
**Serves:** needed by steps 2 to 6 for the board they all read.
**Sees:** [the build order](../artifacts/drips/attica-organizer-loops/build-order.png) · **Ticket:** none · **Source page:** [row F-1](../report/organizer-loops/f-1-loop-system.md)

```text
/drip-execute-plan --request Build the shared machinery for Attica's looping sessions in
/home/molef/Work/attica, on the current branch.

Background
Attica's first finish line is one organizer running a whole event with a venue, an artist, a
service provider and a ticket buyer. The work runs as three standing loops (bugs, architecture,
design) and one organizer loop at a time. This session builds only what those loops share, which
is row F-1 on the outcome board.

Objectives
1. Create the board: python3 ~/.claude/skills/progress-map/scripts/progress_board.py init
   --repo . --outcome "One organizer runs a whole event with all five parties"
2. Add the 18 finish-line rows and row R-1 from report/organizer-loops/board.md as board steps.
   Use each row's outcomes as its proof, with these owners and dependencies:
   setup: F-1
   bug: F-2 (F-1), F-3 (F-2), F-4 (F-1), F-5 (F-1), F-6 (F-1), and F-7, added as done
   arch: A-1 (F-1)
   design: D-1 (F-4), D-2 (D-1, A-1)
   org: O-1 (F-2, F-4, D-1), O-2 (O-1), O-3 (O-2, F-3, F-7, D-2), P-1 (O-3, A-1, F-5, F-6),
   P-2 (P-1), P-3 (P-2), P-4 (P-3), E-1 (P-4)
   friction: R-1 (E-1, F-7)
3. Write artifacts/notes/progress/prompts/shared-rules.md, adapted to Attica.
4. Copy the prompts of route steps 2 to 6 from plans/route-organizer-loops.md into
   session-bugs.md, session-architecture.md, session-design.md, session-organizer.md and
   session-friction.md.
5. Add the 18 desk blocks from artifacts/drips/attica-organizer-loops/calendar-blocks.md to
   board.json with their event ids, so the calendar agent updates them and creates no duplicates.
6. Mark F-1 done only when every check under "What to hand back" passes.

What to read
- plans/route-organizer-loops.md: the route and its table of settled facts.
- report/organizer-loops/board.md and its row pages: what proves each step.
- /home/molef/PhD/concept-composition/artifacts/notes/progress/prompts/shared-rules.md: the
  pattern to adapt. Read it and never write in that project.
- ~/.claude/agents/calendar-cadence.md: the block fields the calendar agent reads.
- environment/overview.md: the processes, ports and database facts.
- artifacts/results/can-each-party-reach-their-dashboard/README.md: how to run the app safely.

What is already known
- backend/main/db.sqlite3 is committed to git, so any loop that runs the app uses a copy.
- The frontend needs the backend on port 8000 and Vite on port 5173, so one app runs at a time.
- Each board "add" redraws the map, so adding 19 steps takes about two minutes.
- The board tool has no command to add a calendar block. Write blocks into board.json once,
  while holding artifacts/notes/progress/.board.lock.
- The init command refuses to run if board.json already exists.
- The 18 desk blocks are already on Google Calendar, one event per block.
- F-7 is done. Its proof is artifacts/results/how-much-friction-event-creation-has/README.md.
- The route, board and walk files are untracked, so a git worktree cannot see them.

When something is missing
- If board.json already exists, stop and ask the user whether to reuse it.
- If a block field is unclear, copy its shape from the PhD board and name the guess at the close.

Rules
- Edit no application code, commit nothing, push nothing and create no calendar event.
- Do not touch artifacts/results/how-attica-actually-works/, which holds another session's work.
- The shared rules must say each code-writing loop works in its own git worktree and branch.
- The shared rules must say a loop creates its worktree on its first tick if it is missing, and
  runs npm install in that worktree's frontend folder.
- The shared rules must say loops call the board and read plans by absolute path in the main
  checkout at /home/molef/Work/attica.
- The shared rules must say a loop holds artifacts/notes/progress/.app.lock while the app runs.
- The shared rules must say: use a database copy, never delete, never merge and never push.
- The shared rules must say every Playwright run passes --output with a folder outside the
  repository, because the default run clears 8 tracked files in frontend/test-results.
- The shared rules must say a loop commits only named paths on its own branch, after the user
  says yes to that row.
- Stop and show the user shared-rules.md before writing the five loop prompts.

What to hand back
- scripts/progress_board.py, artifacts/notes/progress/board.json, shared-rules.md and the five
  loop prompts.
- Proof: after F-1 is done, "ready --owner bug" prints F-2, F-4, F-5 and F-6, "ready --owner
  arch" prints A-1, and "ready --owner" for design, org and friction prints nothing.
- Tick F-1's outcomes on its board page, and add your facts to the route's "What we know so far".

What you will see
- Along the way: the board's ready lists, then the shared rules for a yes.
- At the end: what was asked, each output's path, PASS or MISS on the five ready lists, anything
  still open, and at most one question.

Filing: tied, because this is setup with no screens to record.
Controls: board piece, show. Rules piece, why.
Side routes: board piece, /progress-map to check the map follows its format.
The user judges this from the five printed ready lists and the shared rules.
```

- `added:` worktree, app lock and commit rules (from the five-party check and the untracked route files)
- [x] **Gate:** read the shared rules and say yes before the loop prompts are written. ✓ confirmed by hand 2026-11-22: "yes"
- **Leaves:** `artifacts/notes/progress/board.json` and `artifacts/notes/progress/prompts/`

### 2. 🐛 Run the bug loop until the app tells the truth

You ~60 min · AI ~3.5 h · Sonnet, medium · moves: a truthful, working base

**Objective:** Django at 46 of 46 or more, browser tests logged in, and all five dashboards free of failed requests.
**Outcome:** the fixes on branch `loop/bugs`, each with a regression test.
**Serves:** needed by steps 4 and 5 for logins and a working base.
**Sees:** [the five-party check](../artifacts/results/can-each-party-reach-their-dashboard/README.md) · **Ticket:** none · **Source page:** [the bug-fix master plan](create-event-end-to-end/plans/fixing-create-event/MASTER_PLAN.md)

```text
/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-bugs.md to its end.
Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
Attica's organizer path has known bugs, and its browser tests run logged out. This loop owns board
rows F-2 to F-6, under owner code "bug". It works in the git worktree
/home/molef/Work/attica-loop-bugs on branch loop/bugs, created from commit 17fb238.

Objectives
1. Fix F-2 so the browser tests really log in, then re-classify the autosave and unsaved-changes
   tests.
2. Finish F-4 by walking the plans in getting-in, with the many-to-many roles as the one system.
   Do this straight after F-2, because F-4 releases the design loop and the organizer screens.
3. Fix F-5 so a provider dashboard survives a refresh, and a bad owner id returns 400.
4. Fix F-6 with one documented command that extends bookable dates at least 60 days.
5. Fix the rest of F-3 by walking the three plans in fixing-create-event.

What to read
- plans/create-event-end-to-end/plans/fixing-create-event/MASTER_PLAN.md and its three plans.
- plans/create-event-end-to-end/plans/getting-in/MASTER_PLAN.md and plans 01 to 03.
- artifacts/results/can-each-party-reach-their-dashboard/README.md: the failing requests.
- artifacts/results/can-a-provider-accept-a-booking/README.md: the slot and capacity facts.
- artifacts/results/how-much-friction-event-creation-has/README.md: the old wizard's numbers.
- /home/molef/goal-setting/learning/projects/attica/event-creation/flow-map.md: the wizard's steps.
- runbook/00-INDEX.md and environment/overview.md.

What is already known
- Django passes 44 of 46. The red tests are asset upload (bug 5) and cross-organizer access (bug 6).
- frontend/tests/e2e/create-event.spec.ts:27 writes authTokens, and AuthProvider.jsx:7 reads tokens.
- EventOrganizerDashboard.jsx:252 and EventSelector.jsx:21 call /api/events/my/, which has no
  route. The working route is /api/events/my-events/.
- ProviderDashboard.jsx:318 leaves user out of its dependencies, so a direct load sends
  owner_id=undefined, and scheduling/views.py:118 raises a 500.
- ListingStep4.jsx:51 can overwrite a chosen location, and ListingReview.jsx:184 hides step 1.
- Bugs 3 and 4 (past dates and negative prices) have not been re-checked since August.
- The dev database has bookable slots through 2026-11-26 and none after.
- The user chose the many-to-many roles as the one role system, on 2026-11-22.
- F-7 is done, so the old wizard's numbers are saved before any fix changes it.
- Playwright's default run clears 8 tracked files in frontend/test-results.

When something is missing
- If moving a permission check to roles would lock out a real role, stop that row, show the user
  the check, and carry on with the other rows.
- If the app lock is held, work on a row that needs no running app.

Rules
- Change only what the row needs. A new bug goes in `artifacts/notes/progress/backlog.md`, unless it stops the whole event, as the shared rules say. It is not fixed here.
- Write a test that fails before each fix and passes after it.
- Run the app only on the worktree's own database copy, while holding the app lock.
- Give the user the slot-extending command. Run it on the main database only after a yes.
- Stop for a yes at the end of each row, showing the diff and the proof.

What to hand back
- Each row's outcomes ticked on its page, with commit, test output or screenshot links.
- Proof: "python manage.py test" passes every test, and
  "npm run test:e2e -- --output=/tmp/attica-e2e" reports real results.
- New facts added to the route's "What we know so far".

What you will see
- Along the way: one row at a time, with its failing test, its fix and its passing test.
- At the end: what was asked, each output's path, PASS or MISS per row, anything still open, and
  at most one question.

The user judges this from the test output and the five dashboards in a browser.
```

- [ ] **Gate:** say yes to each row's diff before it is committed on `loop/bugs`.
- **Leaves:** branch `loop/bugs`, ready for you to merge.

### 3. 🏛️ Run the architecture loop, the map every other loop reads

You ~45 min · AI ~2 h, then standing · Opus, high · moves: the whole event drawn

**Objective:** state machines for the event, booking request, booking and ticket, with `file:line` on every transition.
**Outcome:** `artifacts/results/how-the-whole-event-moves/` with its pictures and card.
**Serves:** needed by steps 4 and 5 for the flow to design and build.
**Sees:** [one booking followed through its tables](../artifacts/results/how-one-booking-request-moves/README.md) · **Ticket:** none · **Source page:** [the system read plan](create-event-end-to-end/plans/the-system-in-layers/plans/01-read-the-system-before-drawing-it.md)

```text
/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-architecture.md
to its end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on
every tick.

Background
Every other loop builds from a picture of how an event moves between its five parties. This loop
owns board row A-1, under owner code "arch". It resumes the scheduling walk from August and keeps
the pictures true while the other loops change the code. It changes no application code.

Objectives
1. Resume plans/.walk/scheduling-process-flows.md at its first layer marked "needs a decision".
2. Draw a state machine each for the event, booking request, booking and ticket.
3. Draw one swimlane workflow with a lane per party, from draft to reserved ticket.
4. Mark each transition as working, broken or missing, with its file:line.
5. Draw the three decisions in YOUR_DECISIONS.md as the target state beside today's state.
6. After A-1 is done, compare each loop's branch with the pictures on every tick and redraw what
   changed, until E-1 is done.

What to read
- plans/.walk/scheduling-process-flows.md: the walk to resume.
- plans/create-event-end-to-end/plans/the-system-in-layers/plans/01-read-the-system-before-drawing-it.md
- plans/create-event-end-to-end/plans/contention-and-holds/decisions-taken-here.md
- artifacts/results/how-one-booking-request-moves/README.md: one seeded booking, row by row.
- artifacts/results/can-a-provider-accept-a-booking/README.md: the real accept test.
- artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md: the three decisions already taken.
- context/world/booking.md, booking-request.md, event.md, ticket.md and organizer.md.
- /home/molef/goal-setting/learning/projects/attica/architecture-decisions/: why the slot table
  has its unique constraint.

What is already known
- A real accept works for 1 attendee through both the event and the draft path.
- 200 attendees is refused at accept on the event path, and at the hold on the draft path.
- On the draft path, publish then finishes with no booking, and no frontend file reads
  booking_publish_summary, so the organizer is not told.
- ProviderCard.jsx:122 and :145 always send 1 attendee.
- context/world/booking.md cites finalize_draft_bookings at line 1814, and it is now at 1839.

When something is missing
- If the code contradicts one of the three decisions, show the user both sides before drawing on.
- If artifacts/results/how-attica-actually-works/ still has uncommitted changes, leave it alone
  and ask the user before updating the high-level design.

Rules
- Change no application code.
- Every claim about behaviour carries a file:line, or the output of a run on a database copy.
- Report a wrong context page to the user with the correction, before editing it.
- Stop for a yes when the state machines are first drawn.

What to hand back
- artifacts/results/how-the-whole-event-moves/ with one picture per state machine, the swimlane,
  and a README card.
- Proof: a table with one row per transition, each with its file:line and its status.
- A-1's outcomes ticked, and new facts added to the route's "What we know so far".

What you will see
- Along the way: one state machine at a time, with what works and what is broken marked on it.
- At the end: what was asked, each output's path, PASS or MISS on the transition table, anything
  still open, and at most one question.

The user judges this by tracing one whole event through the swimlane without a gap.
```

- [ ] **Gate:** trace one whole event through the swimlane and say yes.
- **Leaves:** `artifacts/results/how-the-whole-event-moves/`

### 4. 🎨 Run the design loop: one foundation, then the calendar flow

You ~90 min · AI ~3 h · Opus, high · moves: an approved design

**Objective:** one set of tokens and components, and a clickable calendar create flow you approve.
**Outcome:** the foundation on branch `loop/design`, and a private clickable design.
**Serves:** needed by step 5 for every organizer screen.
**Sees:** [the calendar view design plan](/home/molef/goal-setting/learning/ai-engineering/calendar-view-by-harness-corridor/plans/04-the-calendar-view-on-paper.md) · **Ticket:** none · **Source page:** [the design system plans](create-event-end-to-end/plans/the-design-system/MASTER_PLAN.md)

```text
/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-design.md to its
end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
The organizer's screens need to feel efficient and considered. This loop owns board rows D-1 and
D-2, under owner code "design". It works in the git worktree /home/molef/Work/attica-loop-design
on branch loop/design, created from commit 17fb238.

Objectives
1. Walk the design system plans 01 to 05, limited to what the first-event screens use.
2. Produce one page showing every component in its normal, loading and error states.
3. Design the create flow: click an empty calendar slot, fill a quick popover, then choose More
   options to open a full editor.
4. Give the editor sections for the event, schedule, venue, artists, services and tickets.
5. Show each party's request status on the calendar, so the organizer sees who has accepted.
6. Map every field of the current wizard onto the new design, with none lost.

What to read
- plans/create-event-end-to-end/plans/the-design-system/MASTER_PLAN.md and plans 01 to 05.
- /home/molef/goal-setting/learning/ai-engineering/calendar-view-by-harness-corridor/plans/04-the-calendar-view-on-paper.md
- /home/molef/goal-setting/learning/projects/attica/event-creation/flow-map.md: every wizard field.
- /home/molef/goal-setting/learning/projects/attica/interface-craft/: tokens, motion, one cache.
- artifacts/results/how-the-whole-event-moves/: the states the design must show.

What is already known
- The stack is React 19, Vite, Material-UI and TailwindCSS.
- The user's reference is Google Calendar's create flow: slot, quick popover, More options, editor.
- The organizer brings in the venue, artists, service providers and ticket buyers.
- The first ticket is reserved, so the design shows no payment step yet.
- The wizard sends 1 attendee today, so the design must collect the real guest count.

When something is missing
- If the Design artifact type is unavailable, build the same clickable flow as a private page.
- If A-1 is not done, design from flow-map.md and mark the booking states as provisional.

Rules
- Use the Artifact tool's Design type for the clickable flow, and keep it private.
- Change no screen outside the first-event flow.
- Stop for a yes on the tokens, and again on the clickable flow.

What to hand back
- The tokens and components on branch loop/design, and the private design's link.
- A field map file with one row per wizard field and its new home.
- Proof: the field map shows 0 unplaced fields, and the user's written yes is on D-2's page.

What you will see
- Along the way: the component page, then the clickable flow to try.
- At the end: what was asked, each output's path, PASS or MISS on the field map, anything still
  open, and at most one question.

The user judges this by clicking through the design and saying yes.
```

- [ ] **Gate:** click through the design and say yes before step 5 builds it.
- **Leaves:** branch `loop/design`, the private design link and the field map.

### 5. 🎟️ Run the organizer loop, one row at a time

You ~3 h · AI ~10 h · Sonnet, high · moves: the whole event working

**Objective:** one Playwright test takes a new organizer and all four other parties from sign-up to a reserved ticket.
**Outcome:** the working journey on branch `loop/organizer`, proved by row E-1's test.
**Serves:** the chain's outcome.
**Sees:** [the whole-event picture](../artifacts/drips/attica-organizer-loops/whole-event-parties.png) · **Ticket:** none · **Source page:** [what working means](../context/purpose/03-what-working-means.md#the-test)

```text
/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-organizer.md to its
end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
This loop builds the organizer's whole event on the approved design. It owns board rows O-1, O-2,
O-3, P-1, P-2, P-3, P-4 and E-1, under owner code "org", and works on one row at a time. It works
in the git worktree /home/molef/Work/attica-loop-organizer on branch loop/organizer, created from
the bug and design branches after the user has merged them.

Objectives
1. O-1: a new organizer signs up, is onboarded and signs back in.
2. O-2: home and navigation reach create event in at most 2 clicks.
3. O-3: the organizer creates an event from the calendar on the existing draft and publish API.
4. P-1, P-2 and P-3: the organizer books a venue, an artist and a service provider, and each
   accepts from their own login. Start by making capacity count bookings, with guests separate.
5. P-4: a ticket buyer reserves a ticket, and the organizer sees the count.
6. E-1: one Playwright test runs the whole event and checks its database rows.

What to read
- report/organizer-loops/board.md and each row's page: what proves the row.
- artifacts/results/how-the-whole-event-moves/: the flow to build.
- The private design link and field map from the design loop, named on D-2's page.
- artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md: the booking and capacity answers.
- context/purpose/03-what-working-means.md: the test this loop must pass.
- /home/molef/goal-setting/learning/projects/attica/event-creation/flow-map.md

What is already known
- ProviderCard.jsx:122 and :145 send 1 attendee, so providers never see the real guest count.
- A hold that fails today leaves publish with no booking and no message to the organizer.
- EventListingPage.jsx:120 and :127 have ticket buttons with no click handler.
- TicketBuyerDashboard.jsx is 8 lines of static text.
- The new flow must not carry over these old wizard faults:
  NavBar.jsx:120 covers the wizard's fixed headers, including Save & exit.
  ListingReview.jsx:463 sends Back to pricing to step6, and pricing is step5.
  ListingStep3.jsx:350 and ListingStep6.jsx:57 both call themselves Step 2.
  Scroll position carries between steps, so the time window opens 702 px down.
- A ticket row has quantity and payment_status, with no price or tier.
- The first ticket is reserved, and Stripe is planned only after every finish-line row is green.
- The user chose scheduling as the one booking version, on 2026-11-22.
- The user chose slot capacity as bookings at once, with the guest count stored separately.

When something is missing
- If the bug or design branch is unmerged, stop and ask the user to merge it.
- If the capacity change needs a database migration, show it to the user before running it.

Rules
- Before each row, write its plan of 4 to 6 pieces beside its board page.
- Build only the current row. A new bug goes in `artifacts/notes/progress/backlog.md`, unless it stops the whole event, as the shared rules say.
- Take no payment and add no Stripe code.
- Run the app only on the worktree's own database copy, while holding the app lock.
- Stop for a yes at the end of each row, with screenshots and its passing test.

What to hand back
- Each row's outcomes ticked on its page, with screenshots and test output linked.
- Proof: the E-1 Playwright test passes, and its database check prints one event, three bookings
  and one reserved ticket.
- New facts added to the route's "What we know so far".

What you will see
- Along the way: one working screen flow per row, to try in your browser.
- At the end: what was asked, each output's path, PASS or MISS per row, anything still open, and
  at most one question.

The user judges this by running the whole event once by hand, as all five parties.
```

- [ ] **Gate:** try each row in your browser and say yes before the next one starts.
- **Leaves:** branch `loop/organizer` and the E-1 test.

### 6. ✨ Run the friction loop until creating an event feels effortless

You ~2.5 h · AI ~10 h · Opus, high · moves: a simpler create-event flow

**Objective:** each kept round lowers screens, clicks, questions or seconds, and raises none.
**Outcome:** `artifacts/results/how-much-friction-event-creation-has/rounds.md`, with the kept changes on their round branches.
**Serves:** the chain's outcome, a flow that feels convenient and simple.
**Sees:** [the friction loop](../artifacts/drips/attica-organizer-loops/friction-loop.png) · **Ticket:** none · **Source page:** [row R-1](../report/organizer-loops/r-1-friction-loop.md)

```text
/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-friction.md to its
end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
The whole event works, and this loop makes creating one feel effortless for the organizer. It owns
board row R-1, under owner code "friction". Each round removes the worst remaining moment of
friction. Each round has its own branch, loop/friction-round-N, in the git worktree
/home/molef/Work/attica-loop-friction. Round 1 branches from loop/organizer.

Objectives
1. Measure the current flow with run-measurement.py and compare it with the old wizard's baseline.
2. On round 1, run /ux-pipeline over create-event as a new organizer, for a ranked friction list.
3. Take the highest-ranked item that is still open.
4. Use /wireframe-bridge and the Artifact tool's Design type to make 2 or 3 simpler versions.
5. Show the user the versions, each with what it removes, and build only the one they pick.
6. Measure again and run the E-1 test.
7. Keep the round if it passes the keep rule. Otherwise leave its branch unmerged and move on.
8. Rerun /ux-pipeline when the friction list is empty and the stop rule has not been met.

What to read
- artifacts/results/how-much-friction-event-creation-has/README.md: the old wizard's baseline.
- artifacts/results/how-much-friction-event-creation-has/run-measurement.py: repeats the measure.
- frontend/tests/e2e/measure-create-event.spec.ts: drives the old wizard's routes today, so adapt
  it to the new flow and keep what each measure counts.
- report/organizer-loops/r-1-friction-loop.md: what proves this row.
- The private design link and field map, named on row D-2's page.
- artifacts/results/how-the-whole-event-moves/: the states a simpler flow must still respect.
- context/purpose/03-what-working-means.md: the organizer's real test.

What is already known
- The owner's rules are to reduce friction, make each step convenient, remove complexity and
  keep the experience simple.
- A simpler version never asks for something Attica already knows.
- Every screen has one obvious next action.
- The four measures are screens, clicks, questions answered and seconds to publish.
- The old wizard's baseline is 9 screens, 29 clicks, 15 questions and 5.45 seconds.
- Answering only the 6 enforced questions takes 19 clicks and 4.44 seconds.
- The worst screen is Event details, with 12 clicks, 10 questions and 24 visible controls.
- Seconds are scripted machine time, a floor on what a person would take.
- A repeat needs --event-date set inside the bookable slots that exist on that day.
- Each measure is the median of five runs on the same seeded data.
- Keep rule: at least one measure falls, none rises, and the E-1 test passes.
- Seconds count as risen only when the median rises by more than 1 second.
- Stop rule: two rounds in a row with a largest drop under 10%, or 5 rounds.

When something is missing
- If the F-7 baseline is missing, stop and tell the user, because the old wizard has been replaced.
- If the Design artifact type is unavailable, build the versions as private clickable pages.
- If the best idea needs a new backend rule, add it to the board as a row and ask the user.

Rules
- Make one change per round.
- Add no screen, field or setting unless the round removes more than it adds.
- Never delete a branch, and never merge one. The user merges kept rounds.
- Add no payment or Stripe code.
- Run the app only on the worktree's own database copy, while holding the app lock.
- Stop for the user's pick before building, and for a yes after measuring.

What to hand back
- rounds.md with one row per round: the friction, the versions, the pick, and each measure before
  and after.
- One before-and-after screenshot for each kept round, filed beside rounds.md.
- Proof: the measuring spec prints all four measures, and the E-1 test passes.
- R-1's outcomes ticked, and new facts added to the route's "What we know so far".

What you will see
- Along the way: one friction moment per round, 2 or 3 simpler versions, then the numbers.
- At the end: what was asked, each output's path, PASS or MISS on the keep rule per round,
  anything still open, and at most one question.

The user judges each round by using it, and the loop ends on the stop rule.
```

- [ ] **Gate:** pick one version each round, then say yes or no to its measured result.
- **Leaves:** `rounds.md` and one branch per round.

### 7. 🧭 Explain what was built, then route the next stretch

You ~60 min · AI ~15 min · Opus, high · moves: what comes after the finish line

**Objective:** you can explain the whole event without notes, and rows L-1 to L-5 have a route.
**Outcome:** a retrospective, and a new route for tours, profile, posts, your harness and Stripe test payment.
**Serves:** the board's later rows.
**Sees:** [the outcome board](../report/organizer-loops/board.md) · **Ticket:** none · **Source page:** [the agent harness journey](/home/molef/goal-setting/learning/ai-engineering/agent-harness/MASTER_PLAN.md)

```text
/merge-sessions --retro the Attica organizer loops, from plans/route-organizer-loops.md.

Background
The first finish line is green, and the friction loop has met its stop rule. This step
makes that work explainable and sets up what comes next. Rows L-1 to L-5 cover tours, profile,
posts, the user's own harness and Stripe test payment.

Objectives
1. Write the retrospective: what each loop delivered, what it cost and what broke.
2. Tell the user to walk it with /drip-retro on the retrospective file.
3. Emit one prompt for the next route: /skill-route --drip tours, profile, posts, a harness
   taking over one loop, and Stripe test payment for tickets.

What to read
- plans/route-organizer-loops.md and report/organizer-loops/board.md.
- artifacts/notes/progress/board.json: when each step started and finished.
- artifacts/results/how-much-friction-event-creation-has/rounds.md: what each round removed.
- /home/molef/goal-setting/learning/ai-engineering/agent-harness/MASTER_PLAN.md

What is already known
- Stripe test payment was deliberately held until every finish-line row is green.
- checkout/views.py simulates payment and only empties the cart.
- A ticket needs a recorded price and tier before it can be paid for.

When something is missing
- If any finish-line row is not done, stop and name it. Do not write the retrospective.

Rules
- Change no application code, commit nothing and start no payment work.
- Report a loop's real time and failures, including anything that missed its proof.

What to hand back
- The retrospective file under artifacts/notes/session-merges/.
- The next route's prompt in a text block.
- Proof: the board shows all 18 finish-line rows and row R-1 done.

What you will see
- Along the way: nothing until the retrospective is ready.
- At the end: what was asked, each output's path, PASS or MISS on the 19 rows, anything still
  open, and at most one question.

The user judges this by explaining the whole event from the retrospective without notes.
```

- [ ] **Gate:** explain the whole event without notes before starting the next route.
- **Leaves:** the retrospective and the next route's prompt.

## Instructions

*For you to do by hand. Nothing here is delegated.*

Navigation: ⬅️ [Previous](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#quizzes-and-feedback) ➡️

### 8. ✍️ Take your three decisions

- [x] **Do:** read [the three decisions](../artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md) and choose.
- **You should see:** three rows: scheduling as the booking version, capacity as bookings at once, and `roles` as the role system.
- **Done when:** each row names your choice, which it does as of 2026-11-22.

### 9. 🖱️ Try each finished row in the browser

- [ ] **Do:** with the loop's app running, open `http://localhost:5173/login`, sign in with the account the row names, and repeat the click path on its page.
- **You should see:** the screen in the row's screenshot, with no red requests in Chrome DevTools, Network tab.
- **It failed if:** a page shows "Failed to fetch data", a request is red, or a number disagrees with the row's proof.
- **Done when:** you say yes to the loop, or name what is wrong.

### 10. ✍️ Draw the calendar flow on paper first

- [ ] **Do:** on your iPad, draw the week grid, the quick popover and the full editor, then follow [the calendar view design plan](/home/molef/goal-setting/learning/ai-engineering/calendar-view-by-harness-corridor/plans/04-the-calendar-view-on-paper.md) section 1.
- **You should see:** every wizard field placed in the popover or one editor section.
- **Done when:** you can compare your drawing with the design loop's clickable flow in step 4.

### 11. 🖱️ Merge the bug and design branches for the organizer loop

- [ ] **Do:** once rows F-2 to F-6, D-1 and D-2 are done, run these from `/home/molef/Work/attica`:

  ```bash
  git worktree add -b loop/organizer /home/molef/Work/attica-loop-organizer loop/bugs
  git -C /home/molef/Work/attica-loop-organizer merge loop/design
  ```

- **You should see:** the worktree created, then a merge commit with no conflicts.
- **It failed if:** git prints `CONFLICT`. Leave the merge open and ask the design loop to resolve it, showing you the result.
- **Done when:** `git -C /home/molef/Work/attica-loop-organizer log --oneline -3` shows the merge. Then paste step 5's `/loop` lines.

### 12. 🖱️ Judge each friction round by using it

- [ ] **Do:** open each version the loop offers, create one event with it as if you were busy, and pick the one that needs the least thought.
- **You should see:** what the version removes, then screens, clicks, questions and seconds before and after.
- **It failed if:** you hesitate over what to do next, re-enter something Attica already knows, or any measure rises.
- **Done when:** you tell the loop to keep the round or set it aside.

## Quizzes and feedback

Navigation: ⬅️ [Previous](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| After stage | Prepared by | Taken as | A slip goes to | A gap goes to |
|---|---|---|---|---|
| 2 A truthful base | `/quiz-prep-pulse` on the bug loop's files | page by `quiz-cadence`, 5 questions | the next quiz | the harness preflight, then retaken |
| 3 The whole event | `/quiz-prep-pulse` on the state machines | page by `quiz-cadence`, 8 questions | the next quiz | the booking-request plan, then retaken |
| 5 The whole event built | `/quiz-prep-pulse` on the retrospective | page by `quiz-cadence`, 8 questions | step 7's walk | the stage that taught it, then retaken |

## Next step

Navigation: ⬅️ [Previous](#quizzes-and-feedback) | 📋 [TOC](#table-of-contents)

**Start with:** step 1 tonight at 20:30. Say `re-route <what changed>` for a different chain, or `todoist` to file the runbook as ordered
subtasks. The background is in
[the references file](route-organizer-loops-references.md).
