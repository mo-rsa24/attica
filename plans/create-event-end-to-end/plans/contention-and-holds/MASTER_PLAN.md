# Contention And Holds

> **This scope's plans interleave with the parent's.** They are not done as a block. The one
> ordering that matters is the running-order table in [the parent master plan](../../MASTER_PLAN.md#running-order).
> The Plans list below is this folder's contents, not a sequence to follow top to bottom.

## Mission

A resource is never confirmed beyond its capacity for a window, and the thing that prevents it is
enforced by the database rather than checked by application code that the engine silently disables.

Five mechanisms in `backend/main/scheduling/` are written as though they defend that. Two do. The
other three are present, running, and unable to fire: a [row lock](../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> that does nothing on SQLite, a
version column nothing ever compares, and an [idempotency key](../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> the client mints fresh on every call.
The consequence is not an error. Every write succeeds, every response looks correct, and the guard
the next reader assumes is there is not.

This scope makes the defences real, settles what a hold is and when it starts, and proves both by
breaking them on purpose.

---

## What is true today, with a line number on every claim

| | Mechanism | State |
|---|---|---|
| ① | [idempotency key](../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> | the client mints a fresh UUID per call: `frontend/src/api/schedulingApi.js:27` generates it, `:80` calls it inside `createRequest`'s body. It catches a transport retransmission, which resends the same headers. It does not catch a second click or an application-level retry |
| ② | `select_for_update` | 20 call sites in `backend/main/scheduling/services.py`. The engine is SQLite (`backend/main/main/settings.py`), which has no row-level locking, so none of them lock |
| ③ | `version` column | incremented at `services.py:2189` and `:2549`; set at `views.py:157`, `:181`, `:229` by reading the value in Python and writing it back. Nothing anywhere filters on an expected version, so two concurrent edits through those view paths compute the same next number and both succeed |
| ④ | check constraint | `CheckConstraint(capacity_reserved <= capacity_total)` on `AvailabilitySlot`, `models.py:232`. Enforced by SQLite as well as by PostgreSQL. **This one works** |
| ⑤ | publish transaction | `backend/main/events/views.py:501` wraps the draft status change, the event upsert, the draft save and `finalize_draft_bookings` in one `transaction.atomic()`. **This one works** |

**And a sixth thing, traced from the code and not yet run.** `approve_request` creates a
`CheckoutSession` at `services.py:794`, inside an `if is_instant_mode:` branch. `_reserve_capacity`
(`services.py:369`) has exactly three callers: `create_booking` at 602, `start_checkout_session` at
1348, and `reschedule_booking` at 2163. That branch is none of them, so an instant-mode approval
appears to start a thirty-minute hold over capacity that was never taken. Goal 1 settles this by
running it rather than by reading further.

**Zero conflicts have ever been recorded.** `scheduling_bookingconflictincident` is empty, by
`application_check` and by `db_constraint` alike, against 29 booking requests and 2 bookings. The
instrument built to catch a [double-booking](../../../../../../Obsidian/Information%20Technology/Concurrency/Race%20Condition.md#where-to-learn-this)<sub>[1](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=66 "System design interview, chapter 4, Design a rate limiter, Race condition, Works it with numbers: the counter in Redis is 3, two requests both read 3 before ..."), [2](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Keeps two users from booking the same seat with a serializable transaction that reads the se..."), [▶1](https://www.youtube.com/watch?v=d8rmosXttTE&t=71s "Hello Interview, Concurrency in Low-level Design Interviews, Motivating Example, 1:11 to 3:23, The concrete case the rest of the video fixes, from a staff en..."), [▶2](https://www.youtube.com/watch?v=d8rmosXttTE&t=203s "Hello Interview, Concurrency in Low-level Design Interviews, Correctness: Check-Then-Act & Read-Modify-Write, 3:23 to 9:52, The two shapes most race conditio..."), [◆](../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/08-trace-the-race.md "Trace a two-actor race by hand, projects/attica/architecture-decisions, plan 08. Two accept requests drawn on paper as interleaved steps against one free dat...")</sub> has never been asked the question.

The measurements behind all of this are in [the decisions taken here](decisions-taken-here.md).

---

## What this scope assumes `one-booking-truth` will have settled

The parent's table has this scope waiting on scope 4, `one-booking-truth`, which does not exist yet.
This scope was written first because its findings were established first, and it proceeds on two
assumptions that scope 4 owns.

**That a `Booking` is the single record of a confirmed commitment**, and no other table is also
authoritative for whether a resource is taken.

**That `AvailabilitySlot.capacity_reserved` is the one number saying how much of a window is spoken
for.** Every defence below is built around that column being the truth.

If scope 4 decides otherwise, Goals 1 and 3 need rewriting and the exclusion constraint in
Objective 1 changes shape.

---

## Objectives

1. **Make the invariant unrepresentable rather than checked.** Time modelled as a range, non-overlap
   enforced by a database exclusion constraint, which requires PostgreSQL.
2. **Make a repeated user action harmless**, not merely a repeated network packet.
3. **Settle what a hold is**: when it starts, what it reserves, and whether one that reserves
   nothing should exist at all.
4. **Prove all three by breaking them**, so every defence has fired at least once under a failure
   somebody caused on purpose.

## Goals

1. Two concurrent organizers cannot both hold the same slot, shown by a test that **fails before the
   fix and passes after**, with both states observed and recorded.
2. A double click on Request to Book produces one `BookingRequest`, not two.
3. `scheduling_bookingconflictincident` has rows in it, written by deliberate injection, with
   `conflict_source` showing which defence caught each one.
4. Every `select_for_update` call site either locks or is deleted. Twenty sites, none left as
   decoration.
5. Every `version` column either does the job **D4** already specifies for it, stamping each
   projected slot so the booking write path revalidates transactionally, or is dropped with D4
   explicitly overridden in writing. **A counter that guards nothing is worse than no counter**,
   because it reads to the next person as a defence already in place.

## Expected Outcome

Someone reading `scheduling/services.py` can tell which mechanisms defend the invariant, because the
ones that do not have been removed rather than left in place. The database refuses an overlapping
confirmed booking whether or not the application remembered to check. A person has watched two
organizers race for the same slot and seen exactly one of them win.

## Definition of Done

- [ ] Goals 1 through 5 met, each with the evidence named in it
- [ ] PostgreSQL in place, with time as a range and non-overlap enforced by an exclusion constraint.
      `psycopg2-binary==2.9.10` is already in `requirements.txt`
- [ ] ⚠️ The two-organizer test **run and read by a person**, not only written: the run before the
      fix showing both holds succeeding, the run after showing one refused, and the value of
      `capacity_reserved` read directly between approval and publish in both [inferred, owner: human]
- [ ] ⚠️ The migration onto PostgreSQL performed by hand once, the app brought up on it, and one
      booking made end to end through the browser to confirm the stack works [inferred, owner: human]
- [ ] ⚠️ The four failure injections run by hand and their results recorded: kill it halfway, delay
      the queue, duplicate the request, lose the response [inferred, owner: human]
- [ ] Decisions D2, D2a, D6 and L1 closed, each with its reason written down, and D4's
      write-path half either implemented or explicitly deferred to `availability-that-is-true`
- [ ] `environment/` given its rewritten access-paths section, since PostgreSQL replaces SQLite and
      that is the fact most likely to make a command fail
- [ ] `context/` given entries for `hold` and `claim`, neither of which is defined anywhere today
- [ ] The scope has a recall gallery: run
      `/recap-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`
      once every plan above is ✅, and record the Artifact URL it publishes

## Open decisions

**These use the programme's own numbering**, from
[where we landed](../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions),
because `running-the-workers` already cites D2 and D6 by those names and two lists would guarantee
a mistake. Only the last one is local to this scope and it is labelled so it cannot collide.

**D2. When does the hold start?** Programme-level, owned here. The two reviews contradict each
other: the first says contention resolves at request time, the third says the time stays open until
the provider accepts, which is what the code does today. The recommendation on the table is that
`ResourcePolicy.BookingMode` decides, `instant` taking the first semantics and `approval_required`
keeping the current ones, since the field already exists for exactly this.

This blocks Goal 1's test design, because the test has to know which moment it is racing.
`running-the-workers` reads D2's state and proceeds either way; it does not wait on it.

**D2a. Should a hold that reserves nothing exist?** A sub-question of D2 rather than a decision of
its own. Decided by whether a provider approving is a commitment the organizer has already made, or
an offer the organizer has yet to accept. If it is an offer, holding capacity from the moment of
approval charges the artist for the organizer's indecision.

**D4. Slot invalidation.** Programme-level. The recommended mechanism is to stamp each projected
slot with a version and have the booking write path revalidate transactionally, so a search result
is never trusted as still true. **This is what the `version` columns are for**, and it is why Goal 5
is not simply "delete them". Whether D4 is owned here or by `availability-that-is-true` is itself
open; this scope holds the write-path half.

**D6. PostgreSQL.** Programme-level, owned here, and `running-the-workers` already says so. The
recommendation is yes, on correctness rather than speed, with the non-overlap invariant enforced by
a range exclusion constraint rather than only in Python.

**L1. Inject the four failures on SQLite first, or after PostgreSQL?** Local to this scope, hence
the L. On SQLite the injections measure the product as it ships, with ② and ③ inert. On PostgreSQL
they measure the design, with both switched on. Both are worth knowing; the order decides which
question gets answered first.

## Sub-Scopes

None yet.

## Plans

Seven. Numbering is per-folder and is not the running order; the one ordering that matters is the
[parent's running order](../../MASTER_PLAN.md#running-order), where these appear as rows 10a to 10g.

| File | What it does | Status |
|---|---|---|
| [01 Settle what a hold is](plans/01-settle-what-a-hold-is.md) | takes D2 and D2a, writes the `hold` and `claim` context entries | ⚠️ not started |
| [02 Settle what capacity counts](plans/02-settle-what-capacity-counts.md) | decides what `capacity_total` counts, before any constraint is written over it | ⚠️ not started |
| [03 Prove the hole](plans/03-prove-the-hole.md) | races two organizers for one slot and watches it fail | ⚠️ not started |
| [04 Move to PostgreSQL](plans/04-move-to-postgres.md) | takes D6, adds the range exclusion constraint, rewrites what `environment/` says | ⚠️ not started |
| [05 Remove what does not defend](plans/05-remove-what-does-not-defend.md) | twenty lock sites and four version columns: keep, fix or gone | ⚠️ not started |
| [06 Make a repeat harmless](plans/06-make-a-repeat-harmless.md) | derives the [idempotency key](../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> from intent rather than from the moment of sending | ⚠️ not started |
| [07 Break it on purpose](plans/07-break-it-on-purpose.md) | the four injections, and which defence catches what. Closes the scope | ⚠️ not started |

**Do this next.** [02 Settle what capacity counts](plans/02-settle-what-capacity-counts.md), on task
1.1. It waits on nothing, and it is upstream of both the test and the constraint.

## Decisions taken while writing this scope

In [the decisions taken here](decisions-taken-here.md), from a `/drip-walkthrough --system-designer`
walk on 2026-08-28 that read the repository rather than a description of it: the findings with line
numbers, two corrections, and the measurements behind them.

## Environment Context

[The environment index](../../../../environment/00-INDEX.md). Read
[the overview](../../../../environment/overview.md) before any plan here touches data access. The
database engine is the fact this whole scope turns on, and the access-paths section is the one this
scope owes a rewrite once PostgreSQL lands.

## Diagram Prompts

[The illustrated map](diagram-prompts.md). Art direction, meaning palette and glyph vocabulary are
inherited from [the parent map](../../diagram-prompts.md), which is the vocabulary authority.
