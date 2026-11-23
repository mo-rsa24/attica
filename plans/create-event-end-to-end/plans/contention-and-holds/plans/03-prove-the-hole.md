# 🧪 Prove the hole

## Recommended prompt (after run completes)

`/ingest-error-pattern --from-run-log`

## Table of contents

| Section | What is in it |
|---|---|
| [Position in the plan tree](#position-in-the-plan-tree) | third of seven, and why it must fail |
| [Quick context: where you are](#quick-context-where-you-are) | what 01 decided, and what is being raced |
| [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | no pytest, and a red baseline |
| [Considerations](#considerations) | runtime, prerequisites, known issues |
| [The claim](#the-claim) | one sentence |
| [Why this plan exists](#why-this-plan-exists) | why a failing test is the deliverable |
| [What happens (visual)](#what-happens-visual) | the race, on a timeline |
| [Illustrations](#illustrations) | the figure that draws this |
| [Description: what to build](#description-what-to-build) | the four things this produces |
| [Purpose and goal](#purpose-and-goal) | checkable outcomes |
| [Tasks](#tasks) | for Claude |
| [Instructions](#instructions) | for you, by hand |
| [The engagement gate](#the-engagement-gate) | pass and fail |
| [Outputs / Deliverables](#outputs--deliverables) | what exists afterwards |
| [Orchestration](#orchestration) | what to run and when |
| [References](#references) | code, by file and line |
| [Next step](#next-step) | plan 03 |
| [Recommended skill](#recommended-skill) | |
| [Error Matrix](#error-matrix) | empty until a run fills it |

## Position in the plan tree

Navigation: ⬅️ [01 Settle what a hold is](01-settle-what-a-hold-is.md) | 📋 [TOC](#table-of-contents) | [Next](#quick-context-where-you-are) ➡️

Scope: [contention and holds](../MASTER_PLAN.md). Third of seven.

**Waits on [01](01-settle-what-a-hold-is.md)**, which decides which moment this test races. Written
before that, the test picks the answer.

**[04](04-move-to-postgres.md) is its pair.** This plan produces a test that fails; 03 produces the
constraint that makes it pass. Goal 1 of the scope is worded as a before and an after for exactly
this reason, and neither half means anything alone.

The one ordering that matters across the tree is the
[parent's running order](../../../MASTER_PLAN.md#running-order).

## Quick context: where you are

Navigation: ⬅️ [Position in the plan tree](#position-in-the-plan-tree) | 📋 [TOC](#table-of-contents) | [Next](#environment-facts-this-plan-depends-on) ➡️

[01](01-settle-what-a-hold-is.md) has answered D2 and D2a. **Read those answers before writing a
line of this test**, from [the ledger](../decisions-taken-here.md). They say which moment two
organizers collide at, and this plan races that moment and no other.

**What is being tested.** The scope's ledger records, traced from code and never run, that an
instant-mode approval creates a `CheckoutSession` at `services.py:794` without passing through any
of `_reserve_capacity`'s three call sites. If that is right, two organizers can each hold the same
single-capacity slot and neither is refused until one of them publishes.

**This plan is the first time anybody finds out.** `scheduling_checkoutsession` has held zero rows
for the life of this database, and `scheduling_bookingconflictincident` has never recorded a
conflict from either its application check or its database constraint. The mechanism has not been
tested by events; it has not been reached by them.

## Environment facts this plan depends on

Navigation: ⬅️ [Quick context: where you are](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#considerations) ➡️

From [the environment overview](../../../../../environment/overview.md), which is the authority.
Two of these decide how the test is written.

- **There is no working pytest here**, per
  [the known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints).
  `pytest` is absent from `/home/molef/lobola`, from `backend/venv`, and from
  `backend/main/requirements.txt`; the only one on the PATH is `/usr/bin/pytest`, which has no
  Django. Two files named `test_*` are URL configuration modules rather than tests
  (`main/test_urls_cli.py`, `scheduling/test_urls.py`), so collection would fail even once pytest
  were installed. **This test is a `django.test.TransactionTestCase`, run with
  `python manage.py test`.** Do not add pytest to satisfy a preference.
- **`python manage.py test` is not a green baseline.** Two of its 43 tests fail, both in
  `events/tests.py`. **Neither is named anywhere**, which is why task 1.1 below establishes their
  names before anything else runs. Without them, this plan's own red run is unreadable.
- **The Python environment is `/home/molef/lobola`.** `source /home/molef/lobola/bin/activate`.
- **The database is SQLite at `backend/main/db.sqlite3`**, one file, committed, and modified in
  `git status` whenever the app runs. Django's test runner builds a separate test database, so
  nothing here touches the working data. **`TransactionTestCase`, not `TestCase`**: the ordinary
  `TestCase` wraps each test in a transaction that is rolled back, which hides exactly the
  cross-transaction behaviour being tested.

## Considerations

Navigation: ⬅️ [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | 📋 [TOC](#table-of-contents) | [Next](#the-claim) ➡️

**Expected runtime.** A day. Most of it is getting two concurrent writers to interleave reliably on
SQLite, which serialises them.

**Prerequisites.** [01](01-settle-what-a-hold-is.md) closed, with D2 and D2a answered.

**Known issues.** SQLite serialises writers and Django applies a 5-second lock [timeout](../../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Timeout.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=146 "System design interview, chapter 9, Design a web crawler, Short timeout, A crawler gives each web server a maximal wait time and, when a host does not answer..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=362 "System design big archive, How to Debug a Slow API?, Set aggressive timeouts and retries on third-party calls such as Stripe or Google Maps, so one slow prov..."), [▶1](https://www.youtube.com/watch?v=2GAQVXGT_Zw&t=150s "Hussein Nasser, Frontend and Backends Timeouts, Connection Timeout, 2:30 to 5:00, The first of the timeouts a backend sets, before read, wait, usage and resp..."), [▶2](https://www.youtube.com/watch?v=SHkbPm1Wrno&t=3349s "Hello Interview, Networking Essentials for System Design Interviews, Timeouts, Backoff, and Retries, 55:49 to 1:00:15, Timeouts set on calls between services..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/14-payment-notification-and-a-timeout.md "Payment, notification, and a timeout, system-design/foundations, plan 14. The order service calls payment with httpx and a 2-second timeout; a card ending 00...")</sub> by default,
since `DATABASES` carries no `OPTIONS` block. A test that races two real threads may surface
`database is locked` rather than the double hold. **That is a finding, not a broken test**: record
it and see task 2.3, which offers the deterministic alternative.

**The deliverable is a failing test.** A green run here means the test does not reproduce the
finding, and the plan is not done. See [the engagement gate](#the-engagement-gate).

## The claim

Navigation: ⬅️ [Considerations](#considerations) | 📋 [TOC](#table-of-contents) | [Next](#why-this-plan-exists) ➡️

**A test exists that races two organizers for one slot, and it fails on today's code.** The scope's
most expensive finding stops being traced and starts being observed.

## Why this plan exists

Navigation: ⬅️ [The claim](#the-claim) | 📋 [TOC](#table-of-contents) | [Next](#what-happens-visual) ➡️

**The problem.** The ledger's finding 1 was established by reading. Reading is how it was found and
it is not how it should be believed. `_reserve_capacity` has three callers and the instant-mode
branch is none of them, which is strong evidence and not proof: a later line, a signal handler, or
a save override could reserve capacity somewhere the call graph does not show.

**Why a failing test rather than a fix.** Three reasons, and the third is the one that matters.

1. A fix applied to a defect nobody reproduced cannot be shown to have fixed anything.
2. [04](04-move-to-postgres.md) changes the database underneath this code. Without a test written
   first, there is no way to tell whether the exclusion constraint closed this hole or merely
   changed the symptom.
3. **`BookingConflictIncident` distinguishes `application_check` from `db_constraint`.** That field
   exists to answer "which defence caught it", and today it has never held a row. A test that
   forces a conflict is the only way to find out whether the application checks are load-bearing or
   decorative, and that answer determines how much of [04](04-remove-what-does-not-defend.md) is
   deletion and how much is repair.

**What a pass would mean.** If the test goes green on today's code, the ledger's finding 1 is wrong
and something does reserve capacity. That is a good outcome, it is written into the ledger as a
correction, and the scope gets smaller. Say so plainly rather than adjusting the test until it fails.

## What happens (visual)

Navigation: ⬅️ [Why this plan exists](#why-this-plan-exists) | 📋 [TOC](#table-of-contents) | [Next](#illustrations) ➡️

```
  one AvailabilitySlot:  capacity_total = 1,  capacity_reserved = 0
  one MarketplaceResource in instant mode

  ORGANIZER A                         ORGANIZER B
      │                                   │
      │ create_request                    │ create_request
      ▼                                   ▼
  BookingRequest(pending)            BookingRequest(pending)
      │                                   │
      │ approve_request                   │ approve_request
      ▼                                   ▼
  CheckoutSession(active, 30m)       CheckoutSession(active, 30m)
      │                                   │
      └───────────────┬───────────────────┘
                      ▼
              read capacity_reserved
                      │
        expected today: 0   ← both hold, nothing is reserved   ✗ THE ASSERTION
        expected after 03:  the second approval is refused     ✓

  The assertion is on capacity_reserved, not on an exception. Nothing throws today,
  and that is the point: the failure is silent, so the test has to look at the number.
```

## Illustrations

Navigation: ⬅️ [What happens (visual)](#what-happens-visual) | 📋 [TOC](#table-of-contents) | [Next](#description-what-to-build) ➡️

The scope's map at [diagram-prompts.md](../diagram-prompts.md) carries
`Prompt 4 (Subject): Two organizers, one slot`, drawn inside a grey dashed hedge with an
"unconfirmed live" tag because it is traced and not run.

**When this plan closes, that hedge comes off or the piece is deleted.** If the test fails as
expected, re-render it solid with the mark moved from hedged to observed. If the test passes, the
piece is describing something that does not happen and it goes.

## Description: what to build

Navigation: ⬅️ [Illustrations](#illustrations) | 📋 [TOC](#table-of-contents) | [Next](#purpose-and-goal) ➡️

1. **The two known-failing test names**, established by running the suite once and recording what
   fails, then written into
   [the environment overview's known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints)
   so the next person does not have to re-derive them.
2. **A fixture** building one instant-mode resource, one policy, one `AvailabilitySlot` with
   `capacity_total = 1`, and two organizer users.
3. **The race test**, in `backend/main/scheduling/tests.py`, as a `TransactionTestCase`, asserting
   on `capacity_reserved` after both approvals.
4. **The recorded result**: the run output, the value observed, and a line in
   [the ledger](../decisions-taken-here.md) turning finding 1 from traced into observed or into a
   correction.

## Purpose and goal

Navigation: ⬅️ [Description: what to build](#description-what-to-build) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

Serves [objective 4](../MASTER_PLAN.md#objectives): prove it by breaking it. Delivers the first half
of [Goal 1](../MASTER_PLAN.md#goals), the run that fails before the fix.

Checkable outcomes:

1. The two pre-existing failures are named, in the environment overview, with the date.
2. A test exists that races two organizers for one single-capacity slot.
3. It has been run, and its result recorded whichever way it went.
4. `capacity_reserved` has been read directly, by a person, between approval and publish.

## Tasks

Navigation: ⬅️ [Purpose and goal](#purpose-and-goal) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

For Claude to execute. Ask Claude to do these.

### 0. 🧭 Preflight: check this plan before working from it

- [ ] **Run the following prompt:** `/verify-plan @plans/create-event-end-to-end/plans/contention-and-holds/plans/03-prove-the-hole.md`

▶ **Next: [task 1.1](#1--establish-the-baseline-before-adding-to-it)**.

### 1. 📋 Establish the baseline before adding to it

◀ **Needs: [task 0](#0--preflight-check-this-plan-before-working-from-it)**.

- [ ] **1.1 Name the two tests that already fail**  [inferred]
  ```bash
  cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
  python manage.py test 2>&1 | tee /tmp/attica-baseline.txt | tail -30
  grep -E "^(FAIL|ERROR):" /tmp/attica-baseline.txt
  ```
  - Produces: the two names, in full `module.Class.test_method` form, and the failure count.
  - Done when: the `grep` prints exactly two lines and they are recorded. **If it prints a
    different number**, the environment overview's "two of 43" is stale and that is itself the
    finding: record the real number and both counts.
  - ❌ If the suite will not run at all, stop and fix that first. A test added to a suite that does
    not execute proves nothing.

- [ ] **1.2 Write the two names into the environment overview**
  - Edit [the known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints)
    so it names both tests rather than counting them, and add the provenance row with the date.
  - Produces: an overview a reader can act on without running the suite themselves.
  - Done when: `grep -c "test_" environment/overview.md` returns at least 2.

- [ ] **1.3 Read D2 and D2a and write down which moment this test races**
  - From [the ledger](../decisions-taken-here.md).
  - Produces: one line, quoted rather than summarised, naming the function the race happens in.
  - ❌ If D2 is unanswered, stop. This plan waits on [01](01-settle-what-a-hold-is.md) and a test
    written now chooses the answer.

▶ **Next: [task 2.1](#2--build-the-race)**.

### 2. 🔨 Build the race

◀ **Needs: [task 1.3](#1--establish-the-baseline-before-adding-to-it)**.

- [ ] **2.1 Write the fixture**
  - In `backend/main/scheduling/tests.py`. One `MarketplaceResource` with a `ResourcePolicy` whose
    `booking_mode` is `instant` and whose `checkout_hold_minutes` is 30, one `AvailabilitySlot` with
    `capacity_total = 1` and `capacity_reserved = 0`, two organizer users, one provider.
  - Produces: a `setUp` that builds all of it and asserts the slot starts at 0 reserved.
  - Done when: the fixture's own assertion passes, which proves the fixture before the test rests
    on it.

- [ ] **2.2 Write the race as a `TransactionTestCase`**
  - Both organizers call `create_request`, then the provider calls `approve_request` for each.
  - **Assert on `capacity_reserved`**, refetched from the database, not on an exception. Nothing
    raises today, so an assertion on a raise would pass for the wrong reason and read as green.
  - Produces: one test method, named for what it asserts rather than for the bug.
  - Done when: it runs and reports, either way.
  - 💡 `/write-tests backend/main/scheduling/tests.py` ✅ — it knows this repo's test conventions
    and the `TransactionTestCase` distinction is easy to lose by hand.

- [ ] **2.3 If threads deadlock, race deterministically instead**
  - SQLite serialises writers and Django's default 5-second lock [timeout](../../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Timeout.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=146 "System design interview, chapter 9, Design a web crawler, Short timeout, A crawler gives each web server a maximal wait time and, when a host does not answer..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=362 "System design big archive, How to Debug a Slow API?, Set aggressive timeouts and retries on third-party calls such as Stripe or Google Maps, so one slow prov..."), [▶1](https://www.youtube.com/watch?v=2GAQVXGT_Zw&t=150s "Hussein Nasser, Frontend and Backends Timeouts, Connection Timeout, 2:30 to 5:00, The first of the timeouts a backend sets, before read, wait, usage and resp..."), [▶2](https://www.youtube.com/watch?v=SHkbPm1Wrno&t=3349s "Hello Interview, Networking Essentials for System Design Interviews, Timeouts, Backoff, and Retries, 55:49 to 1:00:15, Timeouts set on calls between services..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/14-payment-notification-and-a-timeout.md "Payment, notification, and a timeout, system-design/foundations, plan 14. The order service calls payment with httpx and a 2-second timeout; a card ending 00...")</sub> applies. If two real
    threads produce `database is locked` rather than two holds, **that is a finding worth
    recording**, and then the race is staged by calling the two approvals in sequence within one
    test and asserting the state between them, which tests the same invariant without needing
    [concurrency](../../../../../../../Obsidian/Information%20Technology/Concurrency/Concurrency.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=429 "System design big archive, System Performance Metrics Every Engineer Should Know, Works concurrency as a number: 100 requests a second that each take 5 secon..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=185 "System design interview, chapter 12, Design a chat system, Scalability, Sizes concurrent connections: 1 million concurrent users at about 10 KB of server mem..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=280 "System design big archive, Concurrency is NOT Parallelism, Concurrency as tasks overlapping in time on one core through context switching, good for I/O waits..."), [▶1](https://www.youtube.com/watch?v=I8FeITQvLAk&t=114s "Gaurav Sen, How 100 milliseconds cost Amazon 3 BILLION DOLLARS: Latency, Concurrency and Parallelism, Concurrency Example, 1:54 to 2:28, A worked example of ..."), [▶2](https://www.youtube.com/watch?v=RlM9AfWf1WU&t=13s "ByteByteGo, Concurrency Vs Parallelism!, Concurrency, 0:13 to 1:03, Concurrency defined before parallelism and practical examples of both. Chapter-timed."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/09-reproduce-the-race.md "Reproduce the race against Attica, projects/attica/architecture-decisions, plan 09. Two concurrent accepts fired at the same provider and date against a runn...")</sub>.
  - Produces: either the threaded test, or the sequential one plus a recorded note saying why.
  - Done when: whichever exists, runs.

- [ ] **2.4 Run it and record the result whichever way it goes**
  ```bash
  cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
  python manage.py test scheduling.tests -v 2 2>&1 | tail -40
  ```
  - Produces: the run output, pasted, with the observed `capacity_reserved` value.
  - Done when: the ledger carries a new line under finding 1 saying `observed <date>` with the
    value, **or** a correction saying the finding was wrong and what actually reserves capacity.

▶ **Next: [instruction 3.1](#3--watch-it-happen-in-the-database)**, because a number in a test
assertion and a number a person read are not the same evidence.

## Instructions

Navigation: ⬅️ [Tasks](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#the-engagement-gate) ➡️

For you to follow manually. Do these yourself. This is the Definition of Done criterion that says
the test is run and read by a person.

### 3. 🖥️ Watch it happen in the database

◀ **Needs: [task 2.4](#2--build-the-race)** done, so there is a result to check against.

3.1 **Run the suite yourself and read the tail**
   ```bash
   cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
   python manage.py test scheduling.tests -v 2
   ```
   - Expected result: a failure, with the assertion naming the `capacity_reserved` value it saw.
   - ✅ It fails on the assertion: the finding is observed. Copy the last 20 lines into the ledger.
   - ❌ It errors rather than fails: that is a broken test, not a found defect. The difference
     matters and the two look similar in the output. Read which one it is before recording anything.
   - ❌ It passes: **do not adjust the test until it fails.** Go to 3.3.

3.2 **Read the number by hand, outside the test**
   - Bring the stack up per
     [Stack § 1](../../../../../runbook/running-the-web-app/bringing-the-stack-up.md#1-bring-the-whole-stack-up).
   - Drive two organizers through
     [Booking § 1](../../../../../runbook/driving-the-app/driving-the-booking-flow.md#1-submit-a-booking-request-as-an-organizer)
     against the same resource and date, and approve both per
     [Booking § 2](../../../../../runbook/driving-the-app/driving-the-booking-flow.md#2-answer-a-request-as-a-provider).
   - Then, without publishing either:
     ```bash
     cd /home/molef/Work/attica/backend/main && python3 -c "
     import sqlite3; c=sqlite3.connect('db.sqlite3')
     print('slots:');  [print(' ',r) for r in c.execute('select id, capacity_total, capacity_reserved from scheduling_availabilityslot order by id desc limit 5')]
     print('sessions:');[print(' ',r) for r in c.execute('select id, status, hold_expires_at from scheduling_checkoutsession order by id desc limit 5')]
     "
     ```
   - Expected result: two `active` sessions.
   - ✅ **Write down what `capacity_reserved` reads while two sessions are active.** That number is
     the deliverable of this instruction, and it is the one the Definition of Done asks a person to
     have seen.
   - ❌ No `CheckoutSession` rows appear: the resource was not in instant mode. Check its
     `booking_mode` and repeat. This table has held zero rows for the life of the database, so an
     empty result is the expected first outcome, not a mistake.

3.3 **If the test passed, find out what reserved the capacity**
   - Expected result: something does reserve, and the ledger's finding 1 is wrong.
   - ✅ Find it: `grep -n "capacity_reserved" backend/main/scheduling/*.py` and read every write
     site. Record which one fired and correct the ledger.
   - ❌ You cannot find anything that reserves and the number still moved: check whether a signal or
     a `save()` override is doing it, and record that as its own finding. **A number that changes
     with no visible writer is a bigger problem than the one this plan came to prove.**

▶ **Next: [the engagement gate](#the-engagement-gate)**.

### Z. 🧹 Close out

- [ ] **Run the following prompt, if any run in this plan went red unexpectedly:** `/ingest-error-pattern --from-run-log`
- [ ] **Run the following prompt:** `/sync-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`

## The engagement gate

Navigation: ⬅️ [Instructions](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#outputs--deliverables) ➡️

> A defect that has been read about and never seen is a rumour with a line number. This plan is
> where it becomes a fact, or stops being one.

**Pass**

- The two pre-existing failures are named in the environment overview, with the date
- A test races two organizers for one single-capacity slot and has been run
- Its result is recorded in the ledger either way
- A person has read `capacity_reserved` directly, with two sessions active, and written the number
  down

**Fail**

- The test was adjusted until it failed
- The result was recorded as a failure when the run was an error
- The number came only from the test's assertion and no person read the table

**Partial pass.** A sequential race instead of a threaded one is a pass, provided the reason is
written down. A threaded test that hits `database is locked` is a recorded finding and not a
failure of this plan.

## Outputs / Deliverables

Navigation: ⬅️ [The engagement gate](#the-engagement-gate) | 📋 [TOC](#table-of-contents) | [Next](#orchestration) ➡️

| What | Where |
|---|---|
| the race test and its fixture | `backend/main/scheduling/tests.py` |
| the two pre-existing failures, named | [environment overview, known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints) |
| finding 1 marked observed, or corrected | [the scope's decision ledger](../decisions-taken-here.md) |
| the baseline run output | `/tmp/attica-baseline.txt`, quoted into the ledger |

## Orchestration

Navigation: ⬅️ [Outputs / Deliverables](#outputs--deliverables) | 📋 [TOC](#table-of-contents) | [Next](#references) ➡️

| Command | Triggered by | Outcome |
|---|---|---|
| `/verify-plan` | [task 0](#0--preflight-check-this-plan-before-working-from-it) | this plan is checked before it is worked from |
| `/ingest-error-pattern --from-run-log` | [task Z](#z--close-out), after an unexpected red run | the Error [Matrix](../../../../../../../Obsidian/Mathematics/Linear%20Algebra/Matrix.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/linear-algebra/linear-algebra-textbook.pdf#page=39 "Linear algebra textbook, section 1.3, Matrix notation, then the row-by-column product worked on a 2 by 3 times a 3 by 4 matrix (Example 5, page 43)."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/mathematics-for-machine-learning.pdf#page=28 "Mathematics for machine learning, section 2.2, Matrix addition and multiplication, inverse and transpose, and a system of linear equations written compactly ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/deep-learning-textbook.pdf#page=50 "Deep learning textbook, section 2.2, The matrix product, the element-wise product and its properties, as deep learning uses them."), [▶1](https://www.youtube.com/watch?v=QtAZsWseIKk&t=511s "tilestats, Matrices and matrix operations for beginners 1/2, Matrix multiplication, 8:31 to 12:27, Matrix multiplication for beginners, followed in the next ..."), [▶2](https://www.youtube.com/watch?v=kYB8IZa5AuE&t=212s "3Blue1Brown, Linear transformations and matrices (Essence of linear algebra, chapter 3), Basis vectors and matrices, 3:32 to 6:18, A matrix read as where the..."), [◆](../../../../../../../goal-setting/learning/deep-learning/transformers/textbook/03-multiply-two-matrices-row-by-column.md "Multiply two matrices row by column and say why the order matters, deep-learning/transformers, chapter 03. The same two matrices multiplied in both orders, t...")</sub> below stops being empty |
| `/sync-plan-tree` | [task Z](#z--close-out) | the scope's status comes current |
| `/env-pulse` | after [task 1.2](#1--establish-the-baseline-before-adding-to-it) | the rewritten known-gaps section is checked |

## References

Navigation: ⬅️ [Orchestration](#orchestration) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| What | Where |
|---|---|
| the hold created without reserving | `backend/main/scheduling/services.py:794` |
| the reservation helper | `backend/main/scheduling/services.py:369` |
| its only three callers | `services.py:602`, `:1348`, `:2163` |
| where a request is created | `backend/main/scheduling/services.py:469` |
| the conflict recorder and its two sources | `backend/main/scheduling/models.py:688` |
| the slot's constraints | `backend/main/scheduling/models.py:228`, `:232` |

## Next step

Navigation: ⬅️ [References](#references) | 📋 [TOC](#table-of-contents) | [Next](#recommended-skill) ➡️

[03 Move to PostgreSQL](04-move-to-postgres.md) puts the exclusion constraint in place and makes
this test pass, which is the other half of Goal 1.

## Recommended skill

▶ `/write-tests backend/main/scheduling/tests.py` ✅ — it reads this repo's existing test
conventions rather than assuming pytest, which is the mistake this plan is most likely to make.
   alt: `/demonstrate` once the test is green in 03, to capture the before and after as evidence.

## Error Matrix

Navigation: ⬅️ [Recommended skill](#recommended-skill) | 📋 [TOC](#table-of-contents)

### From global catalog

Empty. Populated by `/ingest-error-pattern` when a run here hits something already catalogued in
`~/.claude/GLOBAL_ERROR_CATALOG.md`.

### From project catalog

Empty. Populated by `/ingest-error-pattern --from-run-log` after an unexpected red run.
