# 🧹 Remove what does not defend

## Recommended prompt (after run completes)

`/ingest-error-pattern --from-run-log`

## Table of contents

| Section | What is in it |
|---|---|
| [Position in the plan tree](#position-in-the-plan-tree) | fifth of seven |
| [Quick context: where you are](#quick-context-where-you-are) | twenty locks and four counters |
| [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | what changed under them |
| [Considerations](#considerations) | runtime, prerequisites, known issues |
| [The claim](#the-claim) | one sentence |
| [Why this plan exists](#why-this-plan-exists) | why deletion is a deliverable |
| [What happens (visual)](#what-happens-visual) | the three fates of a mechanism |
| [Illustrations](#illustrations) | the figure this settles |
| [Description: what to build](#description-what-to-build) | the four things this produces |
| [Purpose and goal](#purpose-and-goal) | checkable outcomes |
| [Tasks](#tasks) | for Claude |
| [Instructions](#instructions) | for you, by hand |
| [The engagement gate](#the-engagement-gate) | pass and fail |
| [Outputs / Deliverables](#outputs--deliverables) | what exists afterwards |
| [Orchestration](#orchestration) | what to run and when |
| [References](#references) | code, by file and line |
| [Next step](#next-step) | plan 06 |
| [Recommended skill](#recommended-skill) | |
| [Error Matrix](#error-matrix) | empty until a run fills it |

## Position in the plan tree

Navigation: ⬅️ [04 Move to PostgreSQL](04-move-to-postgres.md) | 📋 [TOC](#table-of-contents) | [Next](#quick-context-where-you-are) ➡️

Scope: [contention and holds](../MASTER_PLAN.md). Fifth of seven.

**Waits on [04](04-move-to-postgres.md).** Neither mechanism can be judged on SQLite: the [row locks](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub>
do nothing there, so "is this call site correct" has no answer, and a version check cannot be tested
against a genuinely concurrent write.

The one ordering that matters across the tree is the
[parent's running order](../../../MASTER_PLAN.md#running-order).

## Quick context: where you are

Navigation: ⬅️ [Position in the plan tree](#position-in-the-plan-tree) | 📋 [TOC](#table-of-contents) | [Next](#environment-facts-this-plan-depends-on) ➡️

**Two mechanisms, both present, both until now unable to work.**

`select_for_update` appears **twenty times** in `backend/main/scheduling/services.py`. On SQLite it
did nothing. On PostgreSQL every one of those calls now takes a real [row lock](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub>, which means twenty
places where lock ordering, lock duration and deadlock become live questions that nobody has ever
had to answer here.

The `version` column sits on four models. It is incremented at `services.py:2189` and `:2549` with
`F("version") + 1`, and set at `views.py:157`, `:181` and `:229` by reading the value in Python and
writing it back. **Nothing anywhere filters on an expected version.** Those three view paths are
additionally racy with each other: two concurrent edits compute the same next number and both
succeed.

**D4 says what the column is for.** From the programme's
[open decisions](../../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions):
stamp each projected slot with a version, and have the booking write path revalidate transactionally
so a search result is never trusted as still true. This plan holds the write-path half of that.

## Environment facts this plan depends on

Navigation: ⬅️ [Quick context: where you are](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#considerations) ➡️

From [the environment overview](../../../../../environment/overview.md), as rewritten by
[04](04-move-to-postgres.md).

- **The database is PostgreSQL**, and that is the fact this whole plan turns on. Read the rewritten
  access paths, not this plan's memory of them.
- **The Django admin writes skip the service layer**, per
  [the Django admin site](../../../../../environment/django-admin/the-admin-site.md). A lock taken
  in `services.py` protects nothing against an admin edit, which is worth knowing before deciding a
  lock is sufficient.
- **`python manage.py test` has two known failures** in `events/tests.py`, named by
  [03](03-prove-the-hole.md) task 1.1. A third failure here is this plan's doing.

## Considerations

Navigation: ⬅️ [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | 📋 [TOC](#table-of-contents) | [Next](#the-claim) ➡️

**Expected runtime.** Two days. Twenty call sites is the bulk of it, and each needs reading rather
than pattern-matching.

**Prerequisites.** [04](04-move-to-postgres.md) closed.

**Known issues.** Real [row locks](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> introduce deadlock, which SQLite's serialisation hid. Two
transactions taking the same two rows in opposite orders will now deadlock where before one simply
waited. **Expect at least one, and treat it as the plan working**, not as a regression.

**Deletion is a legitimate outcome for any of these.** A mechanism removed with its reason recorded
is a better result than one left in place because removing it felt like losing something.

## The claim

Navigation: ⬅️ [Considerations](#considerations) | 📋 [TOC](#table-of-contents) | [Next](#why-this-plan-exists) ➡️

**Nothing in `scheduling/` reads as a defence without being one.** Every lock either protects
something nameable, or is gone. Every version column either does D4's job, or is dropped.

## Why this plan exists

Navigation: ⬅️ [The claim](#the-claim) | 📋 [TOC](#table-of-contents) | [Next](#what-happens-visual) ➡️

**The problem.** A reader of `services.py` sees twenty locked reads and a version counter and
concludes the [concurrency](../../../../../../../Obsidian/Information%20Technology/Concurrency/Concurrency.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=429 "System design big archive, System Performance Metrics Every Engineer Should Know, Works concurrency as a number: 100 requests a second that each take 5 secon..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=185 "System design interview, chapter 12, Design a chat system, Scalability, Sizes concurrent connections: 1 million concurrent users at about 10 KB of server mem..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=280 "System design big archive, Concurrency is NOT Parallelism, Concurrency as tasks overlapping in time on one core through context switching, good for I/O waits..."), [▶1](https://www.youtube.com/watch?v=I8FeITQvLAk&t=114s "Gaurav Sen, How 100 milliseconds cost Amazon 3 BILLION DOLLARS: Latency, Concurrency and Parallelism, Concurrency Example, 1:54 to 2:28, A worked example of ..."), [▶2](https://www.youtube.com/watch?v=RlM9AfWf1WU&t=13s "ByteByteGo, Concurrency Vs Parallelism!, Concurrency, 0:13 to 1:03, Concurrency defined before parallelism and practical examples of both. Chapter-timed."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/09-reproduce-the-race.md "Reproduce the race against Attica, projects/attica/architecture-decisions, plan 09. Two concurrent accepts fired at the same provider and date against a runn...")</sub> story is handled. Until [04](04-move-to-postgres.md) none of it worked,
and after [04](04-move-to-postgres.md) the locks work but nobody has checked whether they lock the
right rows in the right order for the right duration. **The appearance of a defence has been doing
the job of a defence**, and that is worse than an absence, because an absence gets noticed.

**Why now rather than during [04](04-move-to-postgres.md).** Because the exclusion constraint from
that plan may have made several of these unnecessary. A lock taken to prevent a [double booking](../../../../../../../Obsidian/Information%20Technology/Concurrency/Race%20Condition.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=66 "System design interview, chapter 4, Design a rate limiter, Race condition, Works it with numbers: the counter in Redis is 3, two requests both read 3 before ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Keeps two users from booking the same seat with a serializable transaction that reads the se..."), [▶1](https://www.youtube.com/watch?v=d8rmosXttTE&t=71s "Hello Interview, Concurrency in Low-level Design Interviews, Motivating Example, 1:11 to 3:23, The concrete case the rest of the video fixes, from a staff en..."), [▶2](https://www.youtube.com/watch?v=d8rmosXttTE&t=203s "Hello Interview, Concurrency in Low-level Design Interviews, Correctness: Check-Then-Act & Read-Modify-Write, 3:23 to 9:52, The two shapes most race conditio..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/08-trace-the-race.md "Trace a two-actor race by hand, projects/attica/architecture-decisions, plan 08. Two accept requests drawn on paper as interleaved steps against one free dat...")</sub> that
the database now refuses outright is protecting nothing, and deleting it is the correct outcome.
Judging that before the constraint exists means judging it against the old world.

**Why the version columns are not simply deleted.** D4 already specifies what they are for. Deleting
them would be re-deciding a programme-level decision from inside a scope, which is exactly the
steamroll this tree's conventions exist to prevent. Either implement D4's write-path half here, or
defer it to `availability-that-is-true` in writing. **Not delete it quietly.**

## What happens (visual)

Navigation: ⬅️ [Why this plan exists](#why-this-plan-exists) | 📋 [TOC](#table-of-contents) | [Next](#illustrations) ➡️

```
  each of the 20 select_for_update sites, and each of the 4 version columns,
  leaves this plan by exactly one of three doors:

     KEEP ────▶ it protects something nameable that the constraint does not.
                the reason is written next to it.

     FIX  ────▶ it protects the right thing badly: wrong rows, wrong order,
                held too long, or read-then-write where it should be a filter.

     GONE ────▶ the exclusion constraint or the check constraint now covers it,
                or it never covered anything. deleted, with the reason in the ledger.

  a mechanism that leaves by no door is the failure this plan exists to prevent.
```

## Illustrations

Navigation: ⬅️ [What happens (visual)](#what-happens-visual) | 📋 [TOC](#table-of-contents) | [Next](#description-what-to-build) ➡️

The scope's map draws gates ② [row lock](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> and ③ version check in red, as present and unable to fire,
in `Prompt 2 (Subject): The defence line` and in the capstone.

**When this plan closes, both change.** Whichever of keep, fix or gone each one took, the picture
has to say so: a gate that was deleted comes out of the drawing, and a gate that was fixed becomes
green and closed. **Red is a confirmed defect and neither should still be red afterwards.**

## Description: what to build

Navigation: ⬅️ [Illustrations](#illustrations) | 📋 [TOC](#table-of-contents) | [Next](#purpose-and-goal) ➡️

1. **A table of all twenty `select_for_update` sites**, each with the rows it locks, what it is
   protecting against, whether the exclusion constraint now covers that, and its door: keep, fix or
   gone.
2. **The same for the four `version` columns**, plus the three racy view paths.
3. **The code changes**, one commit per door so the reasons stay attached.
4. **D4's write-path half**, either implemented or deferred in writing to
   `availability-that-is-true`.

## Purpose and goal

Navigation: ⬅️ [Description: what to build](#description-what-to-build) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

Serves [objectives 1 and 4](../MASTER_PLAN.md#objectives). Delivers
[Goals 4 and 5](../MASTER_PLAN.md#goals).

Checkable outcomes:

1. Every one of the twenty call sites has a recorded door and a reason.
2. No `select_for_update` remains whose purpose nobody can state.
3. Every `version` column either participates in a real check or is dropped, with D4 answered
   either way.
4. The three read-then-write view paths are fixed or removed.
5. The test suite has no failures beyond the two known ones.

## Tasks

Navigation: ⬅️ [Purpose and goal](#purpose-and-goal) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

For Claude to execute. Ask Claude to do these.

### 0. 🧭 Preflight: check this plan before working from it

- [ ] **Run the following prompt:** `/verify-plan @plans/create-event-end-to-end/plans/contention-and-holds/plans/05-remove-what-does-not-defend.md`

▶ **Next: [task 1.1](#1--inventory-every-mechanism)**.

### 1. 📋 Inventory every mechanism

◀ **Needs: [task 0](#0--preflight-check-this-plan-before-working-from-it)**.

- [ ] **1.1 List the twenty lock sites with their enclosing functions**
  ```bash
  cd /home/molef/Work/attica/backend/main/scheduling
  grep -n "select_for_update" services.py | while IFS=: read -r n rest; do
    fn=$(awk -v n="$n" 'NR<=n && /^def /{f=$0} NR==n{sub(/\(.*/,"",f); print f}' services.py)
    echo "$n  $fn"
  done
  ```
  - Produces: twenty lines, each a line number and the function it sits in.
  - Done when: the count is twenty. **If it is not twenty**, the ledger's figure is stale and the
    real number is the finding.

- [ ] **1.2 Give each site its four columns**
  - For each: what rows it locks, what it is protecting against, whether
    [04](04-move-to-postgres.md)'s exclusion constraint now covers that, and its door.
  - Produces: the table in `notes.md` beside this plan.
  - Done when: no cell reads "unclear". **A site whose purpose cannot be stated has already told you
    its door**, and that door is `gone`.

- [ ] **1.3 Do the same for the version columns and the racy views**
  - Four models carry `version`. `views.py:157`, `:181` and `:229` do read-then-write on it.
  - Produces: five more rows in the same table.
  - Done when: each names whether D4's mechanism applies to it.

▶ **Next: [task 2.1](#2--walk-each-door)**.

### 2. 🔨 Walk each door

◀ **Needs: [task 1.2](#1--inventory-every-mechanism)**.

- [ ] **2.1 Delete everything behind the `gone` door, in one commit**
  - Produces: one commit whose message lists what was removed and why, referencing the table.
  - Done when: the suite runs with no new failures. **A deletion that breaks a test has found
    something the table missed**; put that site back and re-judge it.

- [ ] **2.2 Fix everything behind the `fix` door, one commit each**
  - Produces: one commit per site, each naming the specific defect: wrong rows, wrong order, held
    too long, or read-then-write.
  - Done when: each commit's message would let a reviewer disagree with it.

- [ ] **2.3 Answer D4's write-path half**
  - Either implement it (stamp the slot's version, have the booking write path filter on the
    expected version inside the transaction, and surface the mismatch as a conflict rather than a
    silent overwrite), or write one paragraph deferring it to `availability-that-is-true` with the
    reason.
  - Produces: either the code, or the paragraph in [the ledger](../decisions-taken-here.md) under
    `## D4's write-path half`.
  - ❌ **Do not drop a `version` column without answering D4.** That would re-decide a
    programme-level decision from inside a scope.

- [ ] **2.4 Fix or remove the three read-then-write view paths**
  - `views.py:157`, `:181`, `:229` compute `obj.version + 1` in Python and write it back.
  - Produces: either an `F()` expression with a version filter, or the removal of the field from
    those serializers.
  - Done when: two concurrent edits through those paths cannot both succeed with the same version
    number.

▶ **Next: [instruction 3](#3--make-a-deadlock-happen-on-purpose)**.

### Z. 🧹 Close out

- [ ] **Run the following prompt, if any run in this plan went red:** `/ingest-error-pattern --from-run-log`
- [ ] **Run the following prompt:** `/sync-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`

## Instructions

Navigation: ⬅️ [Tasks](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#the-engagement-gate) ➡️

For you to follow manually. Do these yourself.

### 3. 🖥️ Make a deadlock happen on purpose

◀ **Needs: [task 2.2](#2--walk-each-door)** done, so the surviving locks are the ones worth testing.

Twenty real [row locks](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> in one module is enough for lock-ordering to matter, and nothing in this
project has ever had to think about it. Better to meet the first deadlock deliberately, in a shell,
than at three in the morning.

3.1 **Open two shells against the same database**
   ```bash
   cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
   python manage.py shell
   ```
   - Expected result: two independent Django shells.
   - ✅ In each, open a transaction and take a `select_for_update()` on a different one of two rows,
     then in each take the other. Shell A locks row 1 then row 2; shell B locks row 2 then row 1.
   - ❌ If nothing blocks at all, you are not in transactions. `transaction.atomic()` has to be
     entered explicitly in a shell, and without it each statement autocommits and no lock is held.

3.2 **Read what PostgreSQL says**
   - Expected result: one shell raises `deadlock detected`.
   - ✅ **Copy the full error, including the process ids and the query it names**, into the ledger.
     It names the two statements involved, which is exactly what makes a future deadlock diagnosable
     rather than mysterious.
   - ❌ One shell simply waits forever: that is lock contention, not a deadlock, and it means the two
     shells took the rows in the same order. Swap the order in one of them.

3.3 **Check the surviving lock sites take rows in a consistent order**
   - With the deadlock's shape in hand, read the table from task 1.2 and ask, for any two sites that
     lock more than one row: do they take them in the same order?
   - ✅ They do: record it as checked, with the ordering rule written down in one line so the next
     lock added follows it.
   - ❌ They do not: **that is a real defect and it belongs in the table as a `fix`**, not as a note.
     Go back to task 2.2.

▶ **Next: [the engagement gate](#the-engagement-gate)**.

## The engagement gate

Navigation: ⬅️ [Instructions](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#outputs--deliverables) ➡️

> The scope's mission is that the defences actually fire. A mechanism that survives this plan
> without a stated reason is one the next reader will trust, and it will be the one that was never
> checked.

**Pass**

- All twenty lock sites and all four version columns have a recorded door and a reason
- Nothing marked `gone` remains in the code
- D4's write-path half is implemented or deferred in writing
- The three read-then-write view paths are fixed or removed
- A deadlock has been produced deliberately and its error text recorded
- The suite has no failures beyond the two known ones

**Fail**

- A site was kept because removing it felt risky, with no stated reason
- A `version` column was dropped without answering D4
- The lock-ordering check in instruction 3.3 was answered from reading rather than from the deadlock

**Partial pass.** Deferring D4 to `availability-that-is-true` is a pass. Deferring it silently is
not.

## Outputs / Deliverables

Navigation: ⬅️ [The engagement gate](#the-engagement-gate) | 📋 [TOC](#table-of-contents) | [Next](#orchestration) ➡️

| What | Where |
|---|---|
| the mechanism table, twenty-five rows | `plans/.../contention-and-holds/plans/notes.md` |
| the deletions and fixes | one commit per door, in `backend/main/scheduling/` |
| D4's write-path answer | [the scope's decision ledger](../decisions-taken-here.md) |
| the deadlock's error text and the ordering rule | the same file |

## Orchestration

Navigation: ⬅️ [Outputs / Deliverables](#outputs--deliverables) | 📋 [TOC](#table-of-contents) | [Next](#references) ➡️

| Command | Triggered by | Outcome |
|---|---|---|
| `/verify-plan` | [task 0](#0--preflight-check-this-plan-before-working-from-it) | this plan is checked before it is worked from |
| `/ingest-error-pattern --from-run-log` | [task Z](#z--close-out) | the deadlock joins the project's error catalog |
| `/sync-plan-tree` | [task Z](#z--close-out) | the scope's status comes current |
| `/code-audit backend/main/scheduling/services.py` | after [task 2.2](#2--walk-each-door) | a second read over the changed locking |

## References

Navigation: ⬅️ [Orchestration](#orchestration) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| What | Where |
|---|---|
| the twenty lock sites | `backend/main/scheduling/services.py`, `select_for_update` |
| the two version increments | `backend/main/scheduling/services.py:2189`, `:2549` |
| the three read-then-write paths | `backend/main/scheduling/views.py:157`, `:181`, `:229` |
| the models carrying `version` | `backend/main/scheduling/models.py:114`, `:153`, `:224`, `:458` |
| the constraint that may make locks redundant | added by [04](04-move-to-postgres.md) |
| D4's programme entry | [where we landed](../../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions) |

## Next step

Navigation: ⬅️ [References](#references) | 📋 [TOC](#table-of-contents) | [Next](#recommended-skill) ➡️

[06 Make a repeat harmless](06-make-a-repeat-harmless.md) fixes the last of the three inert
defences, the [idempotency key](../../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub>.

## Recommended skill

▶ `/code-audit backend/main/scheduling/services.py` ✅ — a second read over twenty changed lock
sites, which is exactly the volume where a human review starts pattern-matching.
   alt: `/code-review` on the diff once the commits exist.

## Error Matrix

Navigation: ⬅️ [Recommended skill](#recommended-skill) | 📋 [TOC](#table-of-contents)

### From global catalog

Empty. Populated by `/ingest-error-pattern` when a run here hits something already catalogued in
`~/.claude/GLOBAL_ERROR_CATALOG.md`.

### From project catalog

Empty. Populated by `/ingest-error-pattern --from-run-log`, and the deadlock from instruction 3.2
is the first entry it should carry.
