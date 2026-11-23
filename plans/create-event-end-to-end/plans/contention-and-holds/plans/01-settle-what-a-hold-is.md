# 🧭 Settle what a hold is

## Recommended prompt (after run completes)

`/ingest-error-pattern --from-run-log`

## Table of contents

| Section | What is in it |
|---|---|
| [Position in the plan tree](#position-in-the-plan-tree) | first of seven, and why nothing else may start |
| [Quick context: where you are](#quick-context-where-you-are) | what the code does today, and the two reviews that disagree |
| [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | the four that shape what can be read |
| [Considerations](#considerations) | runtime, prerequisites, known issues |
| [The claim](#the-claim) | one sentence |
| [Why this plan exists](#why-this-plan-exists) | the problem, and why a test cannot be written before it |
| [What happens (visual)](#what-happens-visual) | the two candidate timelines, side by side |
| [Illustrations](#illustrations) | which figures already exist |
| [Description: what to establish](#description-what-to-establish) | the four things this produces |
| [Purpose and goal](#purpose-and-goal) | checkable outcomes |
| [Tasks](#tasks) | for Claude |
| [Instructions](#instructions) | for you, by hand |
| [The engagement gate](#the-engagement-gate) | pass and fail |
| [Outputs / Deliverables](#outputs--deliverables) | what exists afterwards |
| [Orchestration](#orchestration) | what to run and when |
| [References](#references) | code, by file and line |
| [Next step](#next-step) | plan 02 |
| [Recommended skill](#recommended-skill) | |
| [Error Matrix](#error-matrix) | empty until a run fills it |

## Position in the plan tree

Navigation: 📋 [TOC](#table-of-contents) | [Next](#quick-context-where-you-are) ➡️

Scope: [contention and holds](../MASTER_PLAN.md). First of seven, and it must go first.

[03](03-prove-the-hole.md) writes a test that races two organizers for one slot, and that test
cannot be designed until this plan says which moment it is racing. A test written before the
decision picks the answer by being written first, which is the same failure
[running the workers](../../running-the-workers/plans/01-take-the-execution-decision.md) exists to
avoid one scope over.

[05](05-make-a-repeat-harmless.md) depends on nothing here and may run at the same time.

The one ordering that matters across the tree is the
[parent's running order](../../../MASTER_PLAN.md#running-order).

## Quick context: where you are

Navigation: ⬅️ [Position in the plan tree](#position-in-the-plan-tree) | 📋 [TOC](#table-of-contents) | [Next](#environment-facts-this-plan-depends-on) ➡️

**The code holds at acceptance.** `approve_request` creates the `CheckoutSession` at
`backend/main/scheduling/services.py:794`, inside an `if is_instant_mode:` branch, with
`hold_minutes` from `ResourcePolicy.checkout_hold_minutes` and a default of 30. For every resource
that is not in instant mode, approval starts no hold at all; the organizer reaches
`StartCheckoutAPIView` and `start_checkout_session` (`services.py:1317`) does it instead.

**This plan takes D2**, from the programme's
[open decisions](../../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions).
The two reviews contradict each other: the first says contention must resolve at request time, the
third says the time stays open until the provider accepts. The recommendation on the table is that
`ResourcePolicy.BookingMode` decides per resource, and the field already carries `instant`,
`approval_required` and `hybrid`.

**And it takes D2a, which is the sharper half.** A `CheckoutSession` created at `services.py:794`
goes through none of `_reserve_capacity`'s three callers (`services.py:369`, called from
`create_booking` at 602, `start_checkout_session` at 1348, `reschedule_booking` at 2163), so an
instant-mode hold appears to reserve nothing. Whether a hold that reserves nothing should exist at
all is a design question, not a bug report, and it is settled here. Whether the code really behaves
that way is settled by [03](03-prove-the-hole.md), which runs it.

**`running-the-workers` is already waiting on the answer** and says so: its plan 01 records D2's
state either way and proceeds, because its job list is configuration rather than structure. So this
plan unblocks a sibling scope as well as its own.

## Environment facts this plan depends on

Navigation: ⬅️ [Quick context: where you are](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#considerations) ➡️

From [the environment overview](../../../../../environment/overview.md), which is the authority.

- **Running Attica is four processes started by hand**, per
  [the execution model](../../../../../environment/overview.md#execution-model). Instruction 4 below
  drives the browser, so it needs three of them: [Redis](../../../../../../../Obsidian/Software/Redis.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=62 "System design interview, chapter 4, Design a rate limiter, High-level architecture, Works Redis as the counter store with its two commands: INCR adds one to ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=318 "System design big archive, The life of a Redis query, Why an in-memory store can lose data on a restart, and Redis's two ways to persist it: the append-only ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=97 "System design big archive, Redis vs Memcached, What Redis's data structures are good for: a hash to count clicks, a sorted set to rank and dedupe users, a bi..."), [▶1](https://www.youtube.com/watch?v=ZkwKyUZWkp4&t=0s "Hussein Nasser, Spin up Redis on Docker and learn basic commands, 0:00 to 9:47, Redis started in a Docker container and driven with its basic commands. Whole..."), [▶2](https://www.youtube.com/watch?v=z_NbVtbgBJw&t=0s "ByteByteGo, What Is Redis Really About? Why Is It So Popular?, Introduction to Redis, 0:00 to 2:36, What Redis is, before the chapters on persistence, scalin..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/17-redis-cache-aside-and-the-stale-price.md "Redis cache-aside, and the stale price, system-design/foundations, plan 17. Redis in Docker Compose holding a product price for 60 seconds, read with 'redis-...")</sub>, the backend, and the Vite dev server.
- **Use Daphne, not `runserver`**, for anything touching [websockets](../../../../../../../Obsidian/Information%20Technology/Networking/WebSocket.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=182 "System design interview, chapter 12, Design a chat system, WebSocket, The connection the client opens as HTTP and upgrades through a handshake, bi-directiona..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=190 "System design interview, chapter 12, Design a chat system, Service discovery and 1 on 1 chat flow, Works one message end to end: user A connects to chat serv..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=425 "System design big archive, Can a web server provide real-time updates?, WebSocket against server-sent events: both let the server send the latest data once c..."), [▶1](https://www.youtube.com/watch?v=2Nt-ZrNP22A&t=870s "Hussein Nasser, WebSockets Crash Course, WebSockets Example Code, 14:30 to 36:40, A WebSocket server and client written on screen. Chapter-timed."), [▶2](https://www.youtube.com/watch?v=2Nt-ZrNP22A&t=480s "Hussein Nasser, WebSockets Crash Course, WebSockets Handshake, 8:00 to 11:20, The upgrade handshake that turns an HTTP request into a WebSocket. Chapter-timed."), [◆](../../../../../../../goal-setting/learning/projects/attica/event-creation/plans/02-rebuild-from-scratch/plans/23-channels-websocket-push.md "Channels websocket push, projects/attica/event-creation/plans/02-rebuild-from-scratch, plan 23. A Channels consumer over the Redis channel layer, the '/ws' p...")</sub>:
  `daphne -b 0.0.0.0 -p 8000 main.asgi:application`.
- **The Python environment is `/home/molef/lobola`.** `source /home/molef/lobola/bin/activate`
  before anything with `manage.py`.
- **The database is SQLite at `backend/main/db.sqlite3`**, per
  [the access paths](../../../../../environment/overview.md#access-paths). It is one file, committed
  to the repository, and it shows as modified in `git status` after the app runs. That is normal
  here and not a change anybody made.

**One thing this plan needs that `environment/` does not record**: what an organizer is actually
shown when a hold starts. Instruction 4 establishes it by driving the wizard, because a decision
about when a clock starts should not be taken without seeing whether the person it runs against can
see it.

## Considerations

Navigation: ⬅️ [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | 📋 [TOC](#table-of-contents) | [Next](#the-claim) ➡️

**Expected runtime.** Half a day. Most of it is reading and one browser session; nothing is built.

**Prerequisites.** None in code. The scope's
[decision ledger](../decisions-taken-here.md) should be read first: it carries the findings this
plan reasons from, each with a file and a line.

**Known issues.** `python manage.py test` is not a green baseline: two of its 43 tests fail in
`events/tests.py`, per
[the known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints). This
plan runs no tests, so it does not matter here, and it matters a great deal in
[03](03-prove-the-hole.md).

**What this plan is not.** It does not change code. A plan that decides and implements in one pass
cannot be reviewed, because by the time anyone reads the decision the alternative has already been
written out of the repository.

## The claim

Navigation: ⬅️ [Considerations](#considerations) | 📋 [TOC](#table-of-contents) | [Next](#why-this-plan-exists) ➡️

**A hold has one definition, written down, that says when it starts, what it reserves, and what
happens to it when nobody finishes.** Everything else in this scope is built on top of that
sentence, and today the sentence does not exist anywhere.

## Why this plan exists

Navigation: ⬅️ [The claim](#the-claim) | 📋 [TOC](#table-of-contents) | [Next](#what-happens-visual) ➡️

**The problem.** Three documents describe a hold and they do not agree. The first review says
contention resolves at request time. The third says the time stays open until the provider accepts.
The code does the third for instant-mode resources and does nothing at all for the others. A reader
who wants to know what a hold is has to read all three and then read `services.py` to find out that
none of them fully describes it.

**Why that blocks everything.** Goal 1 of this scope is a test showing two organizers cannot both
hold one slot. That test has to place its two organizers at a specific moment and race them. If the
hold starts at request time, they race in `create_request`. If it starts at acceptance, they race in
`approve_request`, and the first organizer's request may already be approved before the second even
submits. **These are different tests with different pass conditions**, and writing one before the
decision means the decision was made by whoever wrote the test.

**The two things this settles.**

1. **When the clock starts.** The recommendation is that `ResourcePolicy.BookingMode` decides, so
   the answer is per resource rather than global, and the field already exists.
2. **What the clock holds.** A hold that reserves no capacity is not a hold, it is a countdown. If
   the answer to D2a is that approval creates an offer rather than a commitment, then reserving
   nothing is correct and the finding in the ledger is a documentation gap. If the answer is that
   approval commits, then reserving nothing is a defect and [03](03-prove-the-hole.md) proves it.

**Both answers are defensible and the reason matters more than the choice.** Write the reason down.

## What happens (visual)

Navigation: ⬅️ [Why this plan exists](#why-this-plan-exists) | 📋 [TOC](#table-of-contents) | [Next](#illustrations) ➡️

The two candidates, on one timeline. The only difference is where the shaded band starts.

```
CANDIDATE A: the hold starts at request time
  organizer submits          provider answers        organizer publishes
        │                          │                        │
        ├══════════ held ══════════╪════════ held ══════════┤
        ▼                          ▼                        ▼
   capacity taken           approve / decline          booking made
   from this moment         (decline releases)

CANDIDATE B: the hold starts at acceptance          ← what the code does
  organizer submits          provider answers        organizer publishes
        │                          │                        │
        │········ nothing ·········├═════════ held ═════════┤
        ▼                          ▼                        ▼
   nothing reserved         capacity taken here        booking made
                            (30 min by policy)

The gap in candidate B is the whole question. Between submit and answer, the resource is
available to everyone else, and a provider who answers three requests has promised the same
window three times.
```

## Illustrations

Navigation: ⬅️ [What happens (visual)](#what-happens-visual) | 📋 [TOC](#table-of-contents) | [Next](#description-what-to-establish) ➡️

**Two of the six flows are already drawn** and this plan reads them rather than redrawing anything:
[a slot's spare capacity is the whole hold](../../../../../artifacts/scenes/scheduling-process-flows/figure-explainer.md#figure-1-a-slots-spare-capacity-is-the-whole-hold)
and
[seven states, and the provider owns five of them](../../../../../artifacts/scenes/scheduling-process-flows/figure-explainer.md#figure-2-seven-states-and-the-provider-owns-five-of-them).

The scope's own map at [diagram-prompts.md](../diagram-prompts.md) carries
`Prompt 3 (Subject): The hold, and its two clocks`, which is `[planned]` and **should not be
rendered until this plan closes**, because its "starts: provider approves" label is candidate B and
this plan may pick candidate A.

## Description: what to establish

Navigation: ⬅️ [Illustrations](#illustrations) | 📋 [TOC](#table-of-contents) | [Next](#purpose-and-goal) ➡️

1. **A table of what each of the three sources says a hold is**, quoted rather than summarised, with
   the file each came from.
2. **The answer to D2**, with the reason, written into the scope's
   [decision ledger](../decisions-taken-here.md).
3. **The answer to D2a**, with the reason, in the same place.
4. **Two `context/` entries**, for `hold` and `claim`, written to
   `~/.claude/CONTEXT_FORMAT.md` and reachable from
   [the context index](../../../../../context/00-INDEX.md). These cannot be written before the
   decision, which is why they live in this plan and not in a tidy-up at the end.

## Purpose and goal

Navigation: ⬅️ [Description: what to establish](#description-what-to-establish) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

Serves [objective 3](../MASTER_PLAN.md#objectives): settle what a hold is, when it starts, what it
reserves, and whether one that reserves nothing should exist.

Checkable outcomes:

1. D2 is answered in one paragraph naming the mode-by-mode semantics, with the reason.
2. D2a is answered in one paragraph, with the reason.
3. `context/world/` carries an entry for `hold` and one for `claim`, both reachable from the index.
4. [03](03-prove-the-hole.md) can be written without asking a further question.

## Tasks

Navigation: ⬅️ [Purpose and goal](#purpose-and-goal) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

For Claude to execute. Ask Claude to do these.

### 0. 🧭 Preflight: check this plan before working from it

- [ ] **Run the following prompt:** `/verify-plan @plans/create-event-end-to-end/plans/contention-and-holds/plans/01-settle-what-a-hold-is.md`

▶ **Next: [task 1.1](#1--read-what-a-hold-already-means-in-three-places)**.

### 1. 📖 Read what a hold already means, in three places

◀ **Needs: [task 0](#0--preflight-check-this-plan-before-working-from-it)**.

- [ ] **1.1 Quote what the code does, with line numbers**
  - Read `backend/main/scheduling/services.py` at 794 (`approve_request`), 1317 and 1348
    (`start_checkout_session`), and 369 (`_reserve_capacity`), plus
    `backend/main/scheduling/models.py` for `CheckoutSession.hold_minutes`,
    `hold_expires_at`, and `ResourcePolicy.checkout_hold_minutes`.
  - Produces: a table with one row per moment a hold could begin, saying what the code does at that
    moment and which line says so.
  - Done when: every row carries a line number. A row without one is a memory, not a reading.

- [ ] **1.2 Quote what the two reviews say, verbatim**
  - Both are summarised in
    [where we landed](../../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions)
    under D2. Follow it back to the reviews themselves if they are reachable.
  - Produces: the two positions as quotations, each with its source.
  - ❌ If a review cannot be found, write "review N not located on `<date>`" and carry on with what
    exists. An unlocatable source is a fact about the tree, not a reason to stop.

- [ ] **1.3 Count what is actually in the database, so the decision is not taken in the abstract**
  ```bash
  cd /home/molef/Work/attica/backend/main && python3 -c "
  import sqlite3; c=sqlite3.connect('db.sqlite3')
  for q,l in [('select booking_mode, count(*) from scheduling_resourcepolicy group by 1','modes in use'),
              ('select status, count(*) from scheduling_checkoutsession group by 1','checkout sessions'),
              ('select status, count(*) from scheduling_bookingrequest group by 1','booking requests')]:
      print(l); [print('  ',r) for r in c.execute(q)]
  "
  ```
  - Produces: the real distribution of `BookingMode` across resources.
  - Done when: the output is pasted into the notes. **If every resource is in one mode**, the
    recommendation that the mode decides is a decision about a field nobody varies, and that changes
    what D2 is worth. Say so if it is true.

▶ **Next: [instruction 4](#4--see-what-an-organizer-is-shown-when-a-hold-starts)**, because the
options table cannot weigh candidate B without knowing whether the person it runs against can see
the clock.

### 2. ⚖️ Build the options table and take D2 and D2a

◀ **Needs: [instruction 4](#4--see-what-an-organizer-is-shown-when-a-hold-starts)** done, so the
visibility column carries an observation rather than an assumption.

- [ ] **2.1 Write the options table**
  - Columns: the candidate, what it costs the organizer, what it costs the provider, what it costs
    the resource's other suitors, what has to change in code, and whether the organizer can see the
    clock.
  - Rows: candidate A (hold at request), candidate B (hold at acceptance, current), and
    mode-decides (the recommendation).
  - Produces: the table, in this plan's own notes file at `notes.md` beside this plan.
  - Done when: every cell is filled. **An empty cell is the answer to a question nobody asked yet**,
    and it is cheaper to notice now than in plan 03.

- [ ] **2.2 Take D2 and write the reason**
  - Produces: one paragraph in [the decision ledger](../decisions-taken-here.md) under a new
    `## D2: when the hold starts` heading, naming the semantics per `BookingMode` value, the reason,
    and what it costs.
  - Done when: the paragraph would let someone who disagrees reverse it, which means the reason is
    there and not just the choice.

- [ ] **2.3 Take D2a and write the reason**
  - Produces: one paragraph under `## D2a: whether a hold may reserve nothing`.
  - Done when: it says explicitly which of the two readings of the ledger's finding 1 is now the
    project's position: a documentation gap, or a defect that [03](03-prove-the-hole.md) will prove.

- [ ] **2.4 Tell `running-the-workers` the answer is available**
  - Its [plan 01](../../running-the-workers/plans/01-take-the-execution-decision.md) task 1.2 reads
    D2's state and records it either way.
  - Produces: one line added to that plan's task 1.2 detail bullets naming this plan as where the
    answer now lives, with the date.
  - Done when: a reader of that plan reaches the answer in one click.

▶ **Next: [task 3.1](#3--write-the-two-context-entries)**.

### 3. ✍️ Write the two context entries

◀ **Needs: [task 2.3](#2--build-the-options-table-and-take-d2-and-d2a)**, because neither word can be
defined before the decision.

- [ ] **3.1 Write `context/world/hold.md`**
  - Shape per `~/.claude/CONTEXT_FORMAT.md`. It says what a hold is in the real world, who it is
    for, how long it lasts, what ends it, and what a person loses when it expires.
  - Produces: the file, plus its row in [the context index](../../../../../context/00-INDEX.md)
    written as the question a reader would arrive with.
  - Done when: someone who has never read this scope can answer "what happens if I open a checkout
    and walk away" from that file alone.

- [ ] **3.2 Write `context/world/claim.md`, or say why it is not a separate word**
  - Produces: either the file and its index row, or one line in the ledger saying `claim` is a
    synonym for `hold` here and no entry is warranted.
  - ❌ **Do not write an entry for a word the project does not use.** Check first:
    `grep -rin "claim" backend/main/scheduling/ frontend/src/ --include=*.py --include=*.jsx | head`.
    If it appears nowhere, the honest outcome is the one-line note.

▶ **Next: [the engagement gate](#the-engagement-gate)**.

### Z. 🧹 Close out

- [ ] **Run the following prompt, if any run in this plan went red:** `/ingest-error-pattern --from-run-log`
- [ ] **Run the following prompt:** `/sync-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`

## Instructions

Navigation: ⬅️ [Tasks](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#the-engagement-gate) ➡️

For you to follow manually. Do these yourself.

### 4. 🖥️ See what an organizer is shown when a hold starts

◀ **Needs: [task 1](#1--read-what-a-hold-already-means-in-three-places)**.

The ledger records that `approve_request` sends a notification reading "A 30-minute checkout hold
has started automatically." Whether an organizer mid-wizard actually sees that, and whether any
screen shows the time remaining, is not recorded anywhere and decides a column of the options table.

4.1 **Bring the stack up**
   - Follow [Stack § 1](../../../../../runbook/running-the-web-app/bringing-the-stack-up.md#1-bring-the-whole-stack-up).
     Use Daphne, not `runserver`.
   - Expected result: [Redis](../../../../../../../Obsidian/Software/Redis.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=62 "System design interview, chapter 4, Design a rate limiter, High-level architecture, Works Redis as the counter store with its two commands: INCR adds one to ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=318 "System design big archive, The life of a Redis query, Why an in-memory store can lose data on a restart, and Redis's two ways to persist it: the append-only ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=97 "System design big archive, Redis vs Memcached, What Redis's data structures are good for: a hash to count clicks, a sorted set to rank and dedupe users, a bi..."), [▶1](https://www.youtube.com/watch?v=ZkwKyUZWkp4&t=0s "Hussein Nasser, Spin up Redis on Docker and learn basic commands, 0:00 to 9:47, Redis started in a Docker container and driven with its basic commands. Whole..."), [▶2](https://www.youtube.com/watch?v=z_NbVtbgBJw&t=0s "ByteByteGo, What Is Redis Really About? Why Is It So Popular?, Introduction to Redis, 0:00 to 2:36, What Redis is, before the chapters on persistence, scalin..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/17-redis-cache-aside-and-the-stale-price.md "Redis cache-aside, and the stale price, system-design/foundations, plan 17. Redis in Docker Compose holding a product price for 60 seconds, read with 'redis-...")</sub> responding, the backend on `:8000`, Vite on `:5173`.
   - ✅ All three up: continue.
   - ❌ Availability search returns nothing later on: that is five rows failing to line up, not a
     bug you introduced. Go to
     [Availability § 7](../../../../../runbook/preparing-the-data/preparing-artist-availability.md#7-find-out-why-an-artist-is-not-in-the-search-results).

4.2 **Put an instant-mode resource in front of yourself**
   ```bash
   cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
   python manage.py shell -c "
   from scheduling.models import ResourcePolicy
   for p in ResourcePolicy.objects.all()[:10]:
       print(p.id, p.resource_id, p.booking_mode, p.checkout_hold_minutes)
   "
   ```
   - Expected result: a short list with a `booking_mode` per row.
   - ✅ At least one row reads `instant`: note its `resource_id` and use that resource below.
   - ❌ No row reads `instant`: **this is task 1.3's finding arriving early.** Record it, set one
     policy to `instant` by hand for this walkthrough only, and note in the options table that
     instant mode is unused in the seeded data.

4.3 **Send a request as an organizer, and approve it as the provider**
   - Follow [Booking § 1](../../../../../runbook/driving-the-app/driving-the-booking-flow.md#1-submit-a-booking-request-as-an-organizer)
     then [Booking § 2](../../../../../runbook/driving-the-app/driving-the-booking-flow.md#2-answer-a-request-as-a-provider).
   - Expected result: the request moves to approved and a notification reaches the organizer.
   - ✅ Screenshot the organizer's screen at the moment of approval. Save it under
     `runbook/images/booking/` and note whether any countdown, deadline or remaining-time is
     visible anywhere on it.
   - ❌ No notification arrives: check whether the [outbox](../../../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> worker is running. Per
     [the known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints),
     rows pile up when nobody started it, and the dispatch path itself is fine. Run
     [Stack § 4](../../../../../runbook/running-the-web-app/bringing-the-stack-up.md#4-drain-the-outbox)
     and look again.

4.4 **Walk to wizard step 5 and look for the clock**
   - Continue the organizer's session into the wizard and stop at `/listing/<id>/step5`.
   - Expected result: a ticket-pricing screen.
   - ✅ **Write down whether anything on that screen tells the organizer a hold is expiring.**
     This is the observation the options table needs, and it is a yes or a no.
   - ❌ You cannot reach step5 because the draft has no venue: that is the wizard's own gating, not
     a hold problem. Note it and answer the question from step3 instead.

▶ **Next: [task 2.1](#2--build-the-options-table-and-take-d2-and-d2a)**, which fills the visibility
column from what you just wrote down.

## The engagement gate

Navigation: ⬅️ [Instructions](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#outputs--deliverables) ➡️

> Everything in this scope stands on the sentence this plan writes. A decision taken without its
> reason is one that gets retaken every time somebody new reads the code.

**Pass**

- D2 and D2a are both answered in [the ledger](../decisions-taken-here.md), each with its reason
- The options table has no empty cells
- `context/world/hold.md` exists and is reachable from the index
- `claim` either has an entry or a written reason for having none
- [03](03-prove-the-hole.md) can be written without asking a further question

**Fail**

- A decision is recorded with no reason, or with a reason that is a restatement of the choice
- The visibility column was filled from the code rather than from instruction 4

**Partial pass.** If instruction 4 could not be completed because the stack would not come up,
record that, take D2 anyway from the code and the reviews, and mark the visibility column
`unobserved on <date>`. **Do not leave it blank**, because a blank cell and an unobserved one look
identical a month later.

## Outputs / Deliverables

Navigation: ⬅️ [The engagement gate](#the-engagement-gate) | 📋 [TOC](#table-of-contents) | [Next](#orchestration) ➡️

| What | Where |
|---|---|
| the options table | `plans/create-event-end-to-end/plans/contention-and-holds/plans/notes.md` |
| D2 and D2a, answered with reasons | [the scope's decision ledger](../decisions-taken-here.md) |
| what a hold is, in the real world | `context/world/hold.md` |
| what a claim is, or why it is not a word here | `context/world/claim.md` or the ledger |
| one screenshot of the organizer's screen at approval | `runbook/images/booking/` |

## Orchestration

Navigation: ⬅️ [Outputs / Deliverables](#outputs--deliverables) | 📋 [TOC](#table-of-contents) | [Next](#references) ➡️

| Command | Triggered by | Outcome |
|---|---|---|
| `/verify-plan` | [task 0](#0--preflight-check-this-plan-before-working-from-it) | this plan is checked before it is worked from |
| `/ingest-error-pattern --from-run-log` | [task Z](#z--close-out), after any red run | the Error [Matrix](../../../../../../../Obsidian/Mathematics/Linear%20Algebra/Matrix.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/linear-algebra/linear-algebra-textbook.pdf#page=39 "Linear algebra textbook, section 1.3, Matrix notation, then the row-by-column product worked on a 2 by 3 times a 3 by 4 matrix (Example 5, page 43)."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/mathematics-for-machine-learning.pdf#page=28 "Mathematics for machine learning, section 2.2, Matrix addition and multiplication, inverse and transpose, and a system of linear equations written compactly ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/deep-learning-textbook.pdf#page=50 "Deep learning textbook, section 2.2, The matrix product, the element-wise product and its properties, as deep learning uses them."), [▶1](https://www.youtube.com/watch?v=QtAZsWseIKk&t=511s "tilestats, Matrices and matrix operations for beginners 1/2, Matrix multiplication, 8:31 to 12:27, Matrix multiplication for beginners, followed in the next ..."), [▶2](https://www.youtube.com/watch?v=kYB8IZa5AuE&t=212s "3Blue1Brown, Linear transformations and matrices (Essence of linear algebra, chapter 3), Basis vectors and matrices, 3:32 to 6:18, A matrix read as where the..."), [◆](../../../../../../../goal-setting/learning/deep-learning/transformers/textbook/03-multiply-two-matrices-row-by-column.md "Multiply two matrices row by column and say why the order matters, deep-learning/transformers, chapter 03. The same two matrices multiplied in both orders, t...")</sub> below stops being empty |
| `/sync-plan-tree` | [task Z](#z--close-out) | the scope's status and running order come current |
| `/context-pulse` | after [task 3](#3--write-the-two-context-entries) | the new entries are checked against the index |

## References

Navigation: ⬅️ [Orchestration](#orchestration) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| What | Where |
|---|---|
| the hold created at acceptance, instant mode only | `backend/main/scheduling/services.py:794` |
| the other way a hold starts | `backend/main/scheduling/services.py:1317`, `:1348` |
| where capacity is actually reserved | `backend/main/scheduling/services.py:369` |
| its three callers | `services.py:602`, `:1348`, `:2163` |
| the hold's stored deadline and its index | `backend/main/scheduling/models.py:272`, `:287` |
| the policy that sets the window | `backend/main/scheduling/models.py:112` |
| D2 and D2a's programme entry | [where we landed](../../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions) |

## Next step

Navigation: ⬅️ [References](#references) | 📋 [TOC](#table-of-contents) | [Next](#recommended-skill) ➡️

[02 Prove the hole](03-prove-the-hole.md) writes the two-organizer test against whichever moment
this plan chose, and watches it fail.

## Recommended skill

▶ `/drip-context` ✅ — for tasks 3.1 and 3.2. The two entries are exactly what it authors, and it
checks them against the index rather than leaving that to be noticed later.
   alt: `/context-pulse` if you would rather write them by hand and have the index checked after.

For the decision itself: — custom; no skill fits. Taking a decision and writing its reason is the
work, and no skill does it better than reading the table and choosing.

## Error Matrix

Navigation: ⬅️ [Recommended skill](#recommended-skill) | 📋 [TOC](#table-of-contents)

### From global catalog

Empty. Populated by `/ingest-error-pattern` when a run here hits something already catalogued in
`~/.claude/GLOBAL_ERROR_CATALOG.md`.

### From project catalog

Empty. Populated by `/ingest-error-pattern --from-run-log` after a red run in this plan.
