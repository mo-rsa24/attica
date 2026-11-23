# 💥 Break it on purpose

## Recommended prompt (after run completes)

`/ingest-error-pattern --from-run-log`

## Table of contents

| Section | What is in it |
|---|---|
| [Position in the plan tree](#position-in-the-plan-tree) | last of seven, and it may run twice |
| [Quick context: where you are](#quick-context-where-you-are) | what is being broken, and what has never fired |
| [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | what a delayed queue means here |
| [Considerations](#considerations) | runtime, prerequisites, known issues |
| [The claim](#the-claim) | one sentence |
| [Why this plan exists](#why-this-plan-exists) | why an untested defence is not a defence |
| [What happens (visual)](#what-happens-visual) | four breaks, six hops |
| [Illustrations](#illustrations) | what the map owes after this |
| [Description: what to build](#description-what-to-build) | the four things this produces |
| [Purpose and goal](#purpose-and-goal) | checkable outcomes |
| [Tasks](#tasks) | for Claude |
| [Instructions](#instructions) | for you, by hand |
| [The engagement gate](#the-engagement-gate) | pass and fail |
| [Outputs / Deliverables](#outputs--deliverables) | what exists afterwards |
| [Orchestration](#orchestration) | what to run and when |
| [References](#references) | code, by file and line |
| [Next step](#next-step) | the scope closes |
| [Recommended skill](#recommended-skill) | |
| [Error Matrix](#error-matrix) | empty until a run fills it |

## Position in the plan tree

Navigation: ⬅️ [06 Make a repeat harmless](06-make-a-repeat-harmless.md) | 📋 [TOC](#table-of-contents) | [Next](#quick-context-where-you-are) ➡️

Scope: [contention and holds](../MASTER_PLAN.md). Last of seven, and the one that closes it.

**It may run twice, and L1 decides.** From
[the scope's open decisions](../MASTER_PLAN.md#open-decisions): injecting the four failures on
SQLite measures the product as it ships, with the [row lock](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> and the version check inert. Injecting
them after [04](04-move-to-postgres.md) measures the design, with both switched on. **If L1 says
both, the first pass runs before [04](04-move-to-postgres.md) and this plan is opened twice**, which
is why its tasks are written to be repeatable rather than one-shot.

Waits on [05](05-remove-what-does-not-defend.md) and [06](06-make-a-repeat-harmless.md) for the
after-pass, so that what is being broken is the repaired system.

The one ordering that matters across the tree is the
[parent's running order](../../../MASTER_PLAN.md#running-order).

## Quick context: where you are

Navigation: ⬅️ [Position in the plan tree](#position-in-the-plan-tree) | 📋 [TOC](#table-of-contents) | [Next](#environment-facts-this-plan-depends-on) ➡️

**Every defence in this scope is now built, and none of them has ever been reached by a failure.**

Read from `backend/main/db.sqlite3` on 2026-08-28, before any of this scope ran:

| What | Value |
|---|---|
| booking conflict incidents, by `application_check` | 0 |
| booking conflict incidents, by `db_constraint` | 0 |
| [outbox](../../../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> dead letters | 0 |
| checkout sessions ever created | 0 |

`BookingConflictIncident` was built specifically to record a [double booking](../../../../../../../Obsidian/Information%20Technology/Concurrency/Race%20Condition.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=66 "System design interview, chapter 4, Design a rate limiter, Race condition, Works it with numbers: the counter in Redis is 3, two requests both read 3 before ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Keeps two users from booking the same seat with a serializable transaction that reads the se..."), [▶1](https://www.youtube.com/watch?v=d8rmosXttTE&t=71s "Hello Interview, Concurrency in Low-level Design Interviews, Motivating Example, 1:11 to 3:23, The concrete case the rest of the video fixes, from a staff en..."), [▶2](https://www.youtube.com/watch?v=d8rmosXttTE&t=203s "Hello Interview, Concurrency in Low-level Design Interviews, Correctness: Check-Then-Act & Read-Modify-Write, 3:23 to 9:52, The two shapes most race conditio..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/08-trace-the-race.md "Trace a two-actor race by hand, projects/attica/architecture-decisions, plan 08. Two accept requests drawn on paper as interleaved steps against one free dat...")</sub>, and to record **which**
defence caught it. Its `ConflictSource` field is raised at six sites as `application_check` and two
as `db_constraint`. It has never held a row.

**So the question this plan answers is not "does it work".** It is: when it does work, which layer
actually stops the thing, and is the answer the one the code implies.

## Environment facts this plan depends on

Navigation: ⬅️ [Quick context: where you are](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#considerations) ➡️

From [the environment overview](../../../../../environment/overview.md), as rewritten by
[04](04-move-to-postgres.md) for the after-pass.

- **The queue is a table, not a broker.** "Delay the queue" here means not running
  `dispatch_scheduling_outbox`, which per
  [the known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints) is
  the normal state: on 2026-08-22 the table held 23 pending and one manual run cleared them all with
  `processed=23 failed=0 dead_lettered=0`. **The injection is therefore free**: stop running the
  command and the queue is delayed.
- **Running Attica means processes started by hand**, so "kill the service halfway" is done by
  killing a process you started, not by orchestration.
- **The [outbox](../../../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> worker is the one a plan forgets.** That sentence in the execution model is the
  failure this plan makes visible on purpose.

## Considerations

Navigation: ⬅️ [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | 📋 [TOC](#table-of-contents) | [Next](#the-claim) ➡️

**Expected runtime.** A day per pass.

**Prerequisites.** For the after-pass: [04](04-move-to-postgres.md), [05](05-remove-what-does-not-defend.md)
and [06](06-make-a-repeat-harmless.md) closed. For a before-pass, nothing.

**Known issues.** Killing a process mid-transaction can leave a lock held until the connection times
out. On PostgreSQL, check `pg_stat_activity` before concluding the system is wedged.

**This plan is allowed to find nothing.** If all four injections are handled cleanly, that is the
result and the scope closes on it. **Do not escalate an injection until something breaks.**

## The claim

Navigation: ⬅️ [Considerations](#considerations) | 📋 [TOC](#table-of-contents) | [Next](#why-this-plan-exists) ➡️

**Every defence in this scope has fired at least once, under a failure somebody caused deliberately,
and it is recorded which one caught what.**

## Why this plan exists

Navigation: ⬅️ [The claim](#the-claim) | 📋 [TOC](#table-of-contents) | [Next](#what-happens-visual) ➡️

**The problem.** A defence that has never run is indistinguishable from one that does not work.
Every plan before this one ends with a passing test, and a passing test proves the path it tests.
None of them proves what happens when the process dies between two of those paths.

**Why the conflict-source split makes this worth doing properly.** `BookingConflictIncident` already
distinguishes "my code noticed" from "the database refused". Once
[04](04-move-to-postgres.md) is in, both are possible, and **which one fires tells you whether the
application checks are load-bearing or ceremonial.** If every conflict comes back
`db_constraint`, the six application-check sites are belt to a working brace and can be simplified.
If some come back `application_check`, they are catching things the constraint cannot see, and they
stay. That answer cannot be reasoned to; it has to be provoked.

**Why the before-pass is worth considering.** The product ships on SQLite today. Knowing how it
behaves under these four failures *as it is* is a different and equally real question from knowing
how the repaired design behaves. L1 decides whether that is worth a day.

## What happens (visual)

Navigation: ⬅️ [Why this plan exists](#why-this-plan-exists) | 📋 [TOC](#table-of-contents) | [Next](#illustrations) ➡️

```
  the six hops of one booking            the four breaks, and where each lands

  1  search availability
  2  Request to Book          ◀── duplicate the request      (gate ①)
  3  wait                     ◀── lose the response          (gate ①)
  4  provider approves        ◀── delay the queue            (the outbox)
  5  wizard steps 4 to 8
  6  publish                  ◀── kill the service halfway   (gate ⑤)

  for each: what the user sees, what the database holds afterwards,
  and which row, if any, lands in scheduling_bookingconflictincident
```

## Illustrations

Navigation: ⬅️ [What happens (visual)](#what-happens-visual) | 📋 [TOC](#table-of-contents) | [Next](#description-what-to-build) ➡️

**This plan settles every remaining mark in the scope's map.**
[diagram-prompts.md](../diagram-prompts.md) still carries hedged and `[planned]` pieces: the
capstone's "one unit, two holds?" corner, and gate marks that earlier plans changed but nothing has
verified end to end.

When this closes, run `/render-diagrams` on that file. **It is the right moment**, because until now
at least one piece would have been rendered wrong.

## Description: what to build

Navigation: ⬅️ [Illustrations](#illustrations) | 📋 [TOC](#table-of-contents) | [Next](#purpose-and-goal) ➡️

1. **L1, answered**, with the reason, in [the ledger](../decisions-taken-here.md).
2. **Four injection procedures**, each repeatable, each naming what to do and what to look at.
3. **A results table**, one row per injection per pass, recording what the user saw, what the
   database held, and which `conflict_source` fired.
4. **The scope's recall gallery**, which is what closes it.

## Purpose and goal

Navigation: ⬅️ [Description: what to build](#description-what-to-build) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

Serves [objective 4](../MASTER_PLAN.md#objectives). Delivers [Goal 3](../MASTER_PLAN.md#goals) and
closes the scope.

Checkable outcomes:

1. L1 is answered with its reason.
2. All four injections have been run by hand and recorded.
3. `scheduling_bookingconflictincident` holds at least one row, and which source fired is written
   down.
4. The scope's recall gallery exists and its Artifact URL is recorded.

## Tasks

Navigation: ⬅️ [Purpose and goal](#purpose-and-goal) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

For Claude to execute. Ask Claude to do these.

### 0. 🧭 Preflight: check this plan before working from it

- [ ] **Run the following prompt:** `/verify-plan @plans/create-event-end-to-end/plans/contention-and-holds/plans/07-break-it-on-purpose.md`

▶ **Next: [task 1.1](#1--decide-l1-and-prepare-the-injections)**.

### 1. 🧪 Decide L1 and prepare the injections

◀ **Needs: [task 0](#0--preflight-check-this-plan-before-working-from-it)**.

- [ ] **1.1 Answer L1 and write the reason**
  - Produces: a paragraph in [the ledger](../decisions-taken-here.md) under `## L1: where to inject`,
    saying SQLite first, PostgreSQL only, or both, and why.
  - Done when: if the answer is "both", the parent's running order is updated so this plan appears
    twice, before [04](04-move-to-postgres.md) and after [06](06-make-a-repeat-harmless.md).

- [ ] **1.2 Record the before-state, so afterwards means something**
  ```bash
  cd /home/molef/Work/attica/backend/main && python3 -c "
  import sqlite3; c=sqlite3.connect('db.sqlite3')
  for t in ['scheduling_bookingconflictincident','scheduling_outboxevent','scheduling_outboxdeadletter',
            'scheduling_checkoutsession','scheduling_bookingrequest','scheduling_booking']:
      print(t, c.execute(f'select count(*) from {t}').fetchone()[0])
  "
  ```
  - Produces: six counts, dated, in the results table.
  - Done when: they are written down before any injection runs. **After the fact these numbers
    cannot be recovered.**
  - ❌ On the after-pass the database is PostgreSQL; use `manage.py shell` and the [ORM](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Object-Relational%20Mapping.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=c2K5QRYjmeA&t=96s "Patrick God, Object-Relational Mapping Explained for EVERYONE (with Code Examples), Add the Object-Relational Mapper/ORM Entity Framework 7, 1:36 to 2:35, Ad..."), [▶2](https://www.youtube.com/watch?v=t7diJPGxCGo&t=175s "BugBytes, Django ORM Deep Dive - Models, Migrations and Admin UI Integration, Building Django models, 2:55 to 6:19, Django's ORM models built as Python class..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/01-read-sql.md "Read the SQL the ORM emits, projects/attica/architecture-decisions, plan 01. Works it on Attica: the SQL Django emits for the accept-path queryset printed, r...")</sub> instead of
    `sqlite3`.

- [ ] **1.3 Write the four injection procedures**
  - Each: what to set up, the exact action, what to look at, and how to reset.
  - Produces: `procedures/07-injections.md` beside this plan, per
    `~/.claude/PROCEDURE_FILE_SKELETON.md`.
  - Done when: someone else could run all four from that file alone. **They are run twice if L1 says
    both**, which is the whole reason they are a procedure file rather than four task lines.

▶ **Next: [instruction 2](#2--run-the-four-injections)**.

### 3. 📊 Record what fired

◀ **Needs: [instruction 2](#2--run-the-four-injections)** done.

- [ ] **3.1 Fill the results table**
  - One row per injection per pass: what the user saw, what the database held after, which
    `conflict_source` fired if any, and whether anything was silently lost.
  - Produces: the table in `notes.md` beside this plan.
  - Done when: every cell is filled, including the ones that read "nothing happened", which is a
    result and not a blank.

- [ ] **3.2 Answer the question the conflict-source split exists for**
  - Produces: one paragraph in [the ledger](../decisions-taken-here.md) saying whether the
    application checks caught anything the constraint did not.
  - Done when: it names which of the six `application_check` sites, if any, earned their place.
  - ❌ If no conflict incident was recorded at all, say so plainly. **That means the injections did
    not reach the invariant**, and the honest outcome is that Goal 3 is unmet and why.

▶ **Next: [task Z](#z--close-out)**.

### Z. 🧹 Close out

- [ ] **Run the following prompt, if any run in this plan went red:** `/ingest-error-pattern --from-run-log`
- [ ] **Run the following prompt:** `/render-diagrams @plans/create-event-end-to-end/plans/contention-and-holds/diagram-prompts.md` — every mark in the map is finally settled
- [ ] **Run the following prompt:** `/sync-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`
- [ ] **Run the following prompt, once every plan in this scope is ✅:** `/recap-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`
  - Record the Artifact URL it publishes in [the ledger](../decisions-taken-here.md). **This is the
    scope's last Definition of Done criterion** and the one nobody remembers unaided.

## Instructions

Navigation: ⬅️ [Tasks](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#the-engagement-gate) ➡️

For you to follow manually. Do these yourself. This is the Definition of Done criterion that says
the four injections are run by hand.

### 2. 🖥️ Run the four injections

◀ **Needs: [task 1.3](#1--decide-l1-and-prepare-the-injections)** done, so there is a procedure to
follow and a reset for each.

Work from `procedures/07-injections.md`. What follows is what each one is looking for.

2.1 **Duplicate the request**
   - Click Request to Book twice, fast, on the same provider and window.
   - Expected result after [06](06-make-a-repeat-harmless.md): one `BookingRequest`.
   - ✅ One row: gate ① works. Record the `Idempotency-Key` seen on both requests.
   - ❌ Two rows: [06](06-make-a-repeat-harmless.md) did not hold. Reopen it rather than recording a
     failure here.

2.2 **Lose the response**
   - Submit a request, then kill the browser tab before the response returns, and resubmit.
   - Expected result: one row.
   - ✅ Record it.
   - ❌ Two rows: the derivation rule from [06](06-make-a-repeat-harmless.md) task 2.1 is
     reconstructing a different key on the second attempt. **That is a real finding about the rule**,
     not about the mechanism, and it belongs in that plan's notes too.

2.3 **Delay the queue**
   - Do not run `dispatch_scheduling_outbox`. Make a booking. Wait.
   - Expected result: the booking succeeds and no notification arrives.
   - ✅ **Confirm the row is in `scheduling_outboxevent` at `pending` and that nothing anywhere
     reports a problem.** That silence is the finding, and it is the one
     [running-the-workers](../../running-the-workers/MASTER_PLAN.md) exists to fix. Then drain it per
     [Stack § 4](../../../../../runbook/running-the-web-app/bringing-the-stack-up.md#4-drain-the-outbox)
     and confirm the notification arrives late rather than never.
   - ❌ The notification arrives anyway: something else is dispatching. Find it, because the
     execution model says nothing should be.

2.4 **Kill the service halfway**
   - Start a publish, and kill the backend process mid-request.
   - Expected result: the transaction at `events/views.py:501` rolls back entirely.
   - ✅ Check that the draft is not `published`, no `Event` was created, and no `CheckoutSession`
     moved to `finalized`. **All three, not just the first**, because a partial publish would show
     up in exactly one of them.
   - ❌ Any of the three moved: the transaction boundary does not cover what it appears to. That is
     the most serious possible outcome of this plan and it reopens [04](04-move-to-postgres.md).
   - On PostgreSQL, if the system seems wedged afterwards, check `pg_stat_activity` for a connection
     still holding a lock before concluding anything.

▶ **Next: [task 3.1](#3--record-what-fired)**.

## The engagement gate

Navigation: ⬅️ [Instructions](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#outputs--deliverables) ➡️

> The scope's mission is that the defences actually fire. This is the only plan that finds out.

**Pass**

- L1 answered with its reason
- All four injections run by hand and recorded, with before and after counts
- Which `conflict_source` fired is written down, or the honest statement that none did
- The map has been rendered
- The recall gallery exists and its URL is recorded

**Fail**

- An injection was reasoned about rather than run
- The before-counts were reconstructed after the fact
- A conflict incident was recorded but which source fired was not

**Partial pass.** Finding nothing is a pass, provided all four ran. **Goal 3 unmet, with the reason
written, is a legitimate close**: it means the injections did not reach the invariant, and that is
worth knowing.

## Outputs / Deliverables

Navigation: ⬅️ [The engagement gate](#the-engagement-gate) | 📋 [TOC](#table-of-contents) | [Next](#orchestration) ➡️

| What | Where |
|---|---|
| the four injection procedures | `plans/.../contention-and-holds/plans/procedures/07-injections.md` |
| the results table | `plans/.../contention-and-holds/plans/notes.md` |
| L1's answer, and which defence caught what | [the scope's decision ledger](../decisions-taken-here.md) |
| the rendered map | `plans/.../contention-and-holds/diagrams/` |
| the recall gallery URL | the ledger |

## Orchestration

Navigation: ⬅️ [Outputs / Deliverables](#outputs--deliverables) | 📋 [TOC](#table-of-contents) | [Next](#references) ➡️

| Command | Triggered by | Outcome |
|---|---|---|
| `/verify-plan` | [task 0](#0--preflight-check-this-plan-before-working-from-it) | this plan is checked before it is worked from |
| `/ingest-error-pattern --from-run-log` | [task Z](#z--close-out) | what the injections broke joins the catalog |
| `/render-diagrams` | [task Z](#z--close-out) | the map's marks are finally all settled |
| `/sync-plan-tree` | [task Z](#z--close-out) | the scope's status comes current |
| `/recap-plan-tree` | [task Z](#z--close-out), once every plan is ✅ | the scope's recall gallery, which closes it |

## References

Navigation: ⬅️ [Orchestration](#orchestration) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| What | Where |
|---|---|
| the conflict recorder and its two sources | `backend/main/scheduling/models.py:688` |
| the six application-check sites | `services.py:591`, `:610`, `:629`, `:1338`, `:2153`, `:2175` |
| the two db-constraint sites | `services.py:656`, `:2207` |
| the publish transaction being killed | `backend/main/events/views.py:501` |
| the [outbox](../../../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> and its dispatcher | `backend/main/scheduling/management/commands/dispatch_scheduling_outbox.py` |
| L1 | [the scope's open decisions](../MASTER_PLAN.md#open-decisions) |

## Next step

Navigation: ⬅️ [References](#references) | 📋 [TOC](#table-of-contents) | [Next](#recommended-skill) ➡️

**The scope closes here.** Its recall gallery is task Z's last checkbox. After that, the findings
this scope did not own are still waiting:
[running-the-workers](../../running-the-workers/MASTER_PLAN.md) holds the runners, and
`performance-architecture` holds the N+1 when it is created.

## Recommended skill

▶ `/demonstrate` ✅ — the four injections and their before-and-after states are exactly the evidence
it exists to capture, and doing it once here is cheaper than four ad-hoc screenshots.
   alt: `/recap-plan-tree` is already in the close out, and it is what actually ends the scope.

## Error Matrix

Navigation: ⬅️ [Recommended skill](#recommended-skill) | 📋 [TOC](#table-of-contents)

### From global catalog

Empty. Populated by `/ingest-error-pattern` when a run here hits something already catalogued in
`~/.claude/GLOBAL_ERROR_CATALOG.md`.

### From project catalog

Empty, and this is the plan most likely to fill it: four deliberate failures against a system whose
defences have never fired.
