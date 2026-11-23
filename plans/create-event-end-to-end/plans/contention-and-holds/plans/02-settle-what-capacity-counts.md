# 📏 Settle what capacity counts

## Recommended prompt (after run completes)

`/ingest-error-pattern --from-run-log`

## Table of contents

| Section | What is in it |
|---|---|
| [Position in the plan tree](#position-in-the-plan-tree) | second of seven, and upstream of the constraint |
| [Quick context: where you are](#quick-context-where-you-are) | the two units, and the numbers behind them |
| [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | what can be read and what cannot |
| [Considerations](#considerations) | runtime, prerequisites, known issues |
| [The claim](#the-claim) | one sentence |
| [Why this plan exists](#why-this-plan-exists) | why a constraint cannot be written first |
| [What happens (visual)](#what-happens-visual) | the two readings of one number |
| [Illustrations](#illustrations) | which figure needs correcting after this |
| [Description: what to establish](#description-what-to-establish) | the four things this produces |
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

Scope: [contention and holds](../MASTER_PLAN.md). Second of seven.

**Upstream of [03](03-prove-the-hole.md)**, whose test needs an attendee count that will not be
refused for the wrong reason. A race test that fails because the capacity check rejected 200 people
against a slot of 1 has proved nothing about holds.

**Upstream of [04](04-move-to-postgres.md)**, which writes a database constraint over these units. A
hard constraint on top of an unsettled unit is one that refuses correct bookings.

Waits on nothing. It could run before [01](01-settle-what-a-hold-is.md); the order between them is
free.

The one ordering that matters across the tree is the
[parent's running order](../../../MASTER_PLAN.md#running-order).

## Quick context: where you are

Navigation: ⬅️ [Position in the plan tree](#position-in-the-plan-tree) | 📋 [TOC](#table-of-contents) | [Next](#environment-facts-this-plan-depends-on) ➡️

**One number is being asked to mean two things.**

`_reserve_capacity` at `backend/main/scheduling/services.py:369` does
`capacity_reserved = F("capacity_reserved") + attendee_count`, and `_assert_slot_capacity` guards it
with the request's `attendee_count`, raising `ConflictError` with "Slot capacity exceeded for
window" and recording a `BookingConflictIncident` tagged `application_check`.

**The numbers, read from `backend/main/db.sqlite3` on 2026-08-28:**

| What | Value |
|---|---|
| slots with `capacity_total = 1` | 2,602, which is all of them |
| `attendee_count` on existing bookings | 200, on both |
| capacity field on `MarketplaceResource` | none |
| conflict incidents ever recorded | 0 |
| checkout sessions ever created | 0 |

`capacity_total` counts how many bookings a resource can carry at once. `attendee_count` counts
people at an event. The venue cards in the marketplace advertise "Capacity: 300", which is a third
number again and lives nowhere in `scheduling/`.

**Nobody has hit this** because the path has never run with a real attendee count. Both existing
bookings were seeded straight in.

This is finding 12 in [the ledger](../decisions-taken-here.md), traced from code and not run, on
the same footing as finding 1.

## Environment facts this plan depends on

Navigation: ⬅️ [Quick context: where you are](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#considerations) ➡️

From [the environment overview](../../../../../environment/overview.md), which is the authority.

- **The database is SQLite at `backend/main/db.sqlite3`**, one file, committed, and modified in
  `git status` after the app runs. Reading it directly with `python3 -c` is safe and needs no
  server.
- **The Python environment is `/home/molef/lobola`.** `source /home/molef/lobola/bin/activate`
  before anything with `manage.py`.
- **Five rows have to line up for a provider to be bookable**, per
  [what makes a provider bookable](../../../../../environment/django-admin/scheduling-availability.md).
  `capacity_total` is set by `materialize_availability_slots`, so changing what it means changes what
  that command writes.

**One thing not recorded anywhere**: what a venue's advertised "Capacity: 300" is stored as, and
whether anything in `scheduling/` reads it. Instruction 4 establishes it, because a third capacity
number that nothing connects to the first two is either dead data or a missing link, and the two
have different consequences.

## Considerations

Navigation: ⬅️ [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | 📋 [TOC](#table-of-contents) | [Next](#the-claim) ➡️

**Expected runtime.** Half a day. Reading and one decision; nothing is built.

**Prerequisites.** None. This plan can run first in the scope.

**Known issues.** None that bear on it. No tests are run here.

**What this plan is not.** It does not change `_reserve_capacity`. It decides what the number means;
[05](05-remove-what-does-not-defend.md) and [04](04-move-to-postgres.md) act on the answer.

## The claim

Navigation: ⬅️ [Considerations](#considerations) | 📋 [TOC](#table-of-contents) | [Next](#why-this-plan-exists) ➡️

**`capacity_total` has one written meaning, and the code that adds to it uses the same unit.** Until
that sentence exists, every constraint built on the number is built on a guess.

## Why this plan exists

Navigation: ⬅️ [The claim](#the-claim) | 📋 [TOC](#table-of-contents) | [Next](#what-happens-visual) ➡️

**The problem.** Three quantities are in play and only two of them have names.

1. How many bookings a resource can carry in one window. `AvailabilitySlot.capacity_total`, and it
   is 1 everywhere.
2. How many people are coming. `BookingRequest.attendee_count` and `Booking.attendee_count`, and it
   is 200 on both real rows.
3. How many people a venue holds. Shown as "Capacity: 300" in the marketplace, and absent from
   `scheduling/` entirely.

The booking path adds the second into the first. If that is wrong, the first real booking through
it is refused with "Slot capacity exceeded".

**Why the constraint cannot come first.** [04](04-move-to-postgres.md) puts a range exclusion
constraint on confirmed bookings, which expresses "this resource cannot be in two places at once".
That is the right invariant when `capacity_total` is 1 and it is the wrong one if `capacity_total`
is ever meant to be 300. **A database constraint cannot be argued with at runtime.** Getting the
unit wrong here means a constraint that refuses bookings the business wants, discovered in
production, by an organizer.

**Why this is a decision and not a bug fix.** There are two defensible answers.

- **`capacity_total` counts bookings.** Then `_reserve_capacity` should add 1 per booking, not
  `attendee_count`, and attendee count is validated against something else entirely, probably the
  venue's advertised capacity. The exclusion constraint in [04](04-move-to-postgres.md) is exactly
  right.
- **`capacity_total` counts people.** Then `materialize_availability_slots` should be writing the
  resource's real capacity into it rather than 1, `_reserve_capacity` is correct as written, and the
  exclusion constraint is wrong because two bookings sharing a large venue is legitimate.

The first is almost certainly right for artists and vendors, and the second is arguable for venues.
**Whether one model serves all three resource types is the actual question**, and it is exactly the
kind of thing that is cheap to settle now and expensive to discover later.

## What happens (visual)

Navigation: ⬅️ [Why this plan exists](#why-this-plan-exists) | 📋 [TOC](#table-of-contents) | [Next](#illustrations) ➡️

```
  READING A: capacity_total counts BOOKINGS          ← 2,602 slots say 1
     slot: total=1, reserved=0
     a booking for 200 people arrives
     reserve += 1                    -> reserved=1   ✓ slot now full
     a second booking arrives        -> refused      ✓ correct

  READING B: capacity_total counts PEOPLE            ← attendee_count says 200
     slot: total=1, reserved=0
     a booking for 200 people arrives
     reserve += 200                  -> reserved=200
     check: 200 <= 1                 -> FAILS        ✗ refused, wrongly
     organizer is told the artist is unavailable

  The code does reading B's arithmetic against reading A's data.
  Nothing has hit it because this path has never run with a real attendee count.
```

## Illustrations

Navigation: ⬅️ [What happens (visual)](#what-happens-visual) | 📋 [TOC](#table-of-contents) | [Next](#description-what-to-establish) ➡️

[A slot's spare capacity is the whole hold](../../../../../artifacts/scenes/scheduling-process-flows/figure-explainer.md#figure-1-a-slots-spare-capacity-is-the-whole-hold)
already draws this slot and its two numbers.

**After this plan closes, that figure's explainer needs a line saying which unit those numbers are
in**, because it currently shows them without saying, and a picture that shows a number without its
unit is where this confusion started.

The scope's own map carries `Prompt 1 (Subject): The slot as inventory`, which is `[planned]` and
labels the fields without units. Correct it here before rendering.

## Description: what to establish

Navigation: ⬅️ [Illustrations](#illustrations) | 📋 [TOC](#table-of-contents) | [Next](#purpose-and-goal) ➡️

1. **Where each of the three capacity numbers lives**, with a file and a line for each, including
   whether the venue's advertised capacity is connected to anything.
2. **The decision**, written into [the ledger](../decisions-taken-here.md): what `capacity_total`
   counts, whether the answer is the same for artists, vendors and venues, and the reason.
3. **The consequence for `_reserve_capacity`**, named but not implemented: whether it adds 1 or
   `attendee_count`, and which plan changes it.
4. **A `context/` entry for `capacity`**, alongside the `hold` and `claim` entries
   [01](01-settle-what-a-hold-is.md) writes, so the next reader gets the unit for free.

## Purpose and goal

Navigation: ⬅️ [Description: what to establish](#description-what-to-establish) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

Serves [objective 1](../MASTER_PLAN.md#objectives): make the invariant unrepresentable rather than
checked. An invariant cannot be expressed in a constraint until its units are settled.

Checkable outcomes:

1. All three capacity numbers are located, with file and line.
2. `capacity_total`'s meaning is written down, with the reason, and covers all three resource types.
3. The required change to `_reserve_capacity` is named and assigned to a plan.
4. `context/world/capacity.md` exists and is reachable from the index.

## Tasks

Navigation: ⬅️ [Purpose and goal](#purpose-and-goal) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

For Claude to execute. Ask Claude to do these.

### 0. 🧭 Preflight: check this plan before working from it

- [ ] **Run the following prompt:** `/verify-plan @plans/create-event-end-to-end/plans/contention-and-holds/plans/02-settle-what-capacity-counts.md`

▶ **Next: [task 1.1](#1--find-every-capacity-number)**.

### 1. 🔍 Find every capacity number

◀ **Needs: [task 0](#0--preflight-check-this-plan-before-working-from-it)**.

- [ ] **1.1 Locate all three, with file and line**
  ```bash
  cd /home/molef/Work/attica
  grep -rn "capacity" backend/main/scheduling/models.py backend/main/scheduling/services.py | head -30
  grep -rniE "capacity" backend/main/locations/models.py backend/main/artists/models.py backend/main/vendors/models.py | head -20
  grep -rn "capacity" frontend/src/ --include=*.jsx | head -15
  ```
  - Produces: a table with one row per capacity field found: model, field, unit as best understood,
    and whether `scheduling/` reads it.
  - Done when: the venue's advertised capacity is either located in a model or recorded as
    frontend-only. **"Capacity: 300" appears on the venue cards**, so it exists somewhere.

- [ ] **1.2 Confirm what `materialize_availability_slots` writes**
  - Read `backend/main/scheduling/management/commands/materialize_availability_slots.py` and
    whatever it calls.
  - Produces: one line saying where `capacity_total` gets its value and whether it can ever be
    anything but 1.
  - Done when: the line names the assignment, not the command.

- [ ] **1.3 Confirm the arithmetic and the guard**
  - Read `services.py:364` to `:370` (`_reserve_capacity`) and `_assert_slot_capacity` just above it.
  - Produces: the two functions quoted, with the unit each assumes.
  - Done when: it is written down that the guard and the increment use `attendee_count` while the
    data uses 1.

▶ **Next: [instruction 4](#4--find-out-what-the-venue-capacity-is-attached-to)**.

### 2. ⚖️ Take the decision

◀ **Needs: [instruction 4](#4--find-out-what-the-venue-capacity-is-attached-to)** done, so the
venue row in the table is an observation.

- [ ] **2.1 Write the options table**
  - Rows: reading A (counts bookings), reading B (counts people), and split-by-resource-type.
  - Columns: what `materialize_availability_slots` writes, what `_reserve_capacity` adds, whether
    the exclusion constraint in [04](04-move-to-postgres.md) is correct under it, and what breaks
    for each of artist, vendor and venue.
  - Produces: the table in `notes.md` beside this plan.
  - Done when: no cell is empty, and the venue column is filled from instruction 4 rather than
    assumed.

- [ ] **2.2 Take the decision and write the reason**
  - Produces: a paragraph in [the ledger](../decisions-taken-here.md) under
    `## What capacity_total counts`, naming the unit, whether it is uniform across resource types,
    and the reason.
  - Done when: someone who disagrees could reverse it from what is written.
  - ❌ If the honest answer is that venues need a different model from artists and vendors, **say
    so and stop rather than forcing one**. That is a decomposition, and it is
    `/decompose-plan`'s job, not a task line here.

- [ ] **2.3 Name the change to `_reserve_capacity` and assign it**
  - Produces: one line naming what the function should add, and which plan makes the change.
  - Done when: the receiving plan's Description mentions it. A named change with no owner is a note.

▶ **Next: [task 3.1](#3--write-the-capacity-context-entry)**.

### 3. ✍️ Write the capacity context entry

◀ **Needs: [task 2.2](#2--take-the-decision)**.

- [ ] **3.1 Write `context/world/capacity.md`**
  - Shape per `~/.claude/CONTEXT_FORMAT.md`. It says which capacity is which, in the real world, and
    what each one refuses.
  - Produces: the file, plus its row in [the context index](../../../../../context/00-INDEX.md).
  - Done when: a reader can answer "why was my booking for 200 people refused" from it alone.
  - 💡 `/drip-context` ✅ — the same skill [01](01-settle-what-a-hold-is.md) uses for `hold` and
    `claim`. Do all three in one pass if the two plans run close together.

▶ **Next: [the engagement gate](#the-engagement-gate)**.

### Z. 🧹 Close out

- [ ] **Run the following prompt, if any run in this plan went red:** `/ingest-error-pattern --from-run-log`
- [ ] **Run the following prompt:** `/sync-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`

## Instructions

Navigation: ⬅️ [Tasks](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#the-engagement-gate) ➡️

For you to follow manually. Do these yourself.

### 4. 🖥️ Find out what the venue capacity is attached to

◀ **Needs: [task 1](#1--find-every-capacity-number)**.

The marketplace shows "Capacity: 300" on venue cards. Whether that number reaches `scheduling/` at
all decides whether reading B is even implementable, and no file records the answer.

4.1 **Bring the stack up and open the marketplace step**
   - Follow [Stack § 1](../../../../../runbook/running-the-web-app/bringing-the-stack-up.md#1-bring-the-whole-stack-up).
   - Navigate to a draft's `/listing/<id>/step3` and select the Venues tab.
   - Expected result: venue cards, each showing a capacity figure.
   - ✅ Note two venues and their advertised capacities.
   - ❌ No venues listed: seed them per
     [Seeding § 1](../../../../../runbook/preparing-the-data/seeding-and-resetting-data.md#1-seed-the-marketplace-providers).

4.2 **Find where that number came from**
   - Open the browser's Network tab, reload the step, and find the request that returned the venue
     list. Read the capacity field's name in the JSON.
   - Expected result: a field name.
   - ✅ Write it down, then `grep -rn "<that field name>" backend/main/ --include=*.py | head`. This
     is the link between the advertised number and the model.
   - ❌ The number is not in the response and appears to be hardcoded in the frontend: **that is the
     finding.** Record it. It means the venue's real capacity is not modelled at all, and reading B
     is not implementable without new data.

4.3 **Check whether `scheduling/` ever reads it**
   ```bash
   cd /home/molef/Work/attica && grep -rn "<that field name>" backend/main/scheduling/ | head
   ```
   - Expected result: probably nothing.
   - ✅ Nothing: the venue capacity and the slot capacity are unconnected, which settles the venue
     column of the options table.
   - ❌ Something: read it and record what it does with the number, because that is a fourth place
     capacity is being reasoned about.

▶ **Next: [task 2.1](#2--take-the-decision)**.

## The engagement gate

Navigation: ⬅️ [Instructions](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#outputs--deliverables) ➡️

> A database constraint cannot be argued with at runtime. Writing one over a unit nobody settled
> means discovering the unit in production, from an organizer who was told an available artist was
> unavailable.

**Pass**

- All three capacity numbers are located, each with a file and a line, or recorded as absent
- `capacity_total`'s meaning is written in the ledger with its reason
- The answer covers artists, vendors and venues, or says explicitly that they need different models
- `context/world/capacity.md` exists and is reachable
- The change to `_reserve_capacity` is named and assigned to a plan

**Fail**

- The decision names a unit without saying what happens to the other two numbers
- The venue column was filled from the code without instruction 4 being run

**Partial pass.** If instruction 4 shows the venue capacity is frontend-only, that is a complete
answer and a finding worth its own line, not a gap.

## Outputs / Deliverables

Navigation: ⬅️ [The engagement gate](#the-engagement-gate) | 📋 [TOC](#table-of-contents) | [Next](#orchestration) ➡️

| What | Where |
|---|---|
| the three capacity numbers, located | `plans/.../contention-and-holds/plans/notes.md` |
| the options table | the same file |
| what `capacity_total` counts, with the reason | [the scope's decision ledger](../decisions-taken-here.md) |
| what capacity means in the real world | `context/world/capacity.md` |

## Orchestration

Navigation: ⬅️ [Outputs / Deliverables](#outputs--deliverables) | 📋 [TOC](#table-of-contents) | [Next](#references) ➡️

| Command | Triggered by | Outcome |
|---|---|---|
| `/verify-plan` | [task 0](#0--preflight-check-this-plan-before-working-from-it) | this plan is checked before it is worked from |
| `/ingest-error-pattern --from-run-log` | [task Z](#z--close-out), after any red run | the Error [Matrix](../../../../../../../Obsidian/Mathematics/Linear%20Algebra/Matrix.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/linear-algebra/linear-algebra-textbook.pdf#page=39 "Linear algebra textbook, section 1.3, Matrix notation, then the row-by-column product worked on a 2 by 3 times a 3 by 4 matrix (Example 5, page 43)."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/mathematics-for-machine-learning.pdf#page=28 "Mathematics for machine learning, section 2.2, Matrix addition and multiplication, inverse and transpose, and a system of linear equations written compactly ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/deep-learning-textbook.pdf#page=50 "Deep learning textbook, section 2.2, The matrix product, the element-wise product and its properties, as deep learning uses them."), [▶1](https://www.youtube.com/watch?v=QtAZsWseIKk&t=511s "tilestats, Matrices and matrix operations for beginners 1/2, Matrix multiplication, 8:31 to 12:27, Matrix multiplication for beginners, followed in the next ..."), [▶2](https://www.youtube.com/watch?v=kYB8IZa5AuE&t=212s "3Blue1Brown, Linear transformations and matrices (Essence of linear algebra, chapter 3), Basis vectors and matrices, 3:32 to 6:18, A matrix read as where the..."), [◆](../../../../../../../goal-setting/learning/deep-learning/transformers/textbook/03-multiply-two-matrices-row-by-column.md "Multiply two matrices row by column and say why the order matters, deep-learning/transformers, chapter 03. The same two matrices multiplied in both orders, t...")</sub> below stops being empty |
| `/sync-plan-tree` | [task Z](#z--close-out) | the scope's status comes current |
| `/context-pulse` | after [task 3](#3--write-the-capacity-context-entry) | the new entry is checked against the index |

## References

Navigation: ⬅️ [Orchestration](#orchestration) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| What | Where |
|---|---|
| the increment, in attendee units | `backend/main/scheduling/services.py:369` |
| the guard that raises before it | `backend/main/scheduling/services.py`, `_assert_slot_capacity` |
| the reservation wrapper and its conflict record | `backend/main/scheduling/services.py:372` onward |
| the slot's two capacity fields | `backend/main/scheduling/models.py:206` onward |
| the check constraint that enforces the relation | `backend/main/scheduling/models.py:232` |
| what writes `capacity_total` | `backend/main/scheduling/management/commands/materialize_availability_slots.py` |

## Next step

Navigation: ⬅️ [References](#references) | 📋 [TOC](#table-of-contents) | [Next](#recommended-skill) ➡️

[03 Prove the hole](03-prove-the-hole.md) races two organizers for one slot, using an attendee count
that this plan has established will not be refused for the wrong reason.

## Recommended skill

▶ `/drip-context` ✅ — for task 3.1, and worth running once across `hold`, `claim` and `capacity`
together if this plan and [01](01-settle-what-a-hold-is.md) close near each other.

For the decision itself: — custom; no skill fits.

## Error Matrix

Navigation: ⬅️ [Recommended skill](#recommended-skill) | 📋 [TOC](#table-of-contents)

### From global catalog

Empty. Populated by `/ingest-error-pattern` when a run here hits something already catalogued in
`~/.claude/GLOBAL_ERROR_CATALOG.md`.

### From project catalog

Empty. Populated by `/ingest-error-pattern --from-run-log` after a red run in this plan.
