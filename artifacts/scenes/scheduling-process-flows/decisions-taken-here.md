# Decisions taken here: scheduling process flows

Produced by `/drip-walkthrough --system-designer` on 2026-08-28, six layers, walked against the
repository rather than against a description of it. Every choice below could have gone the other
way, and each is recorded with its reason so it can be reversed by someone who disagrees rather
than rediscovered by someone who is confused.

**This walk established facts and surfaced decisions. It did not make most of them.** Four of the
six layers end at `needs a decision`, and that is the honest state, not an unfinished one.

## What actually defends the booking invariant today

Two things: the check constraint `capacity_reserved <= capacity_total` on `AvailabilitySlot`, and
the `transaction.atomic()` wrapping publish at `events/views.py:501`.

Everything else built to defend it is present and cannot fire.

## The eleven findings, ranked by what they cost

| # | The finding | Evidence | Cost if left |
|---|---|---|---|
| 1 | ~~An instant-mode approval starts a checkout hold that reserves no capacity~~ **Fixed** | the `is_instant_mode` branch of `approve_request` now locks the overlapping slots, asserts capacity, records a conflict incident when it is short, and calls `_reserve_capacity`, which is what `start_checkout_session` has always done. Covered by `InstantModeHoldCapacityTests` in `scheduling/tests.py`, three tests, green | was: two organizers hold the same slot and the loser finds out at publish. The sharper cost was that expiring such a hold released a seat it never took, so **scheduling `expire_checkout_holds` would have caused the [double-booking](../../../../../Obsidian/Information%20Technology/Concurrency/Race%20Condition.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=66 "System design interview, chapter 4, Design a rate limiter, Race condition, Works it with numbers: the counter in Redis is 3, two requests both read 3 before ..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Keeps two users from booking the same seat with a serializable transaction that reads the se..."), [▶1](https://www.youtube.com/watch?v=d8rmosXttTE&t=71s "Hello Interview, Concurrency in Low-level Design Interviews, Motivating Example, 1:11 to 3:23, The concrete case the rest of the video fixes, from a staff en..."), [▶2](https://www.youtube.com/watch?v=d8rmosXttTE&t=203s "Hello Interview, Concurrency in Low-level Design Interviews, Correctness: Check-Then-Act & Read-Modify-Write, 3:23 to 9:52, The two shapes most race conditio..."), [◆](../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/08-trace-the-race.md "Trace a two-actor race by hand, projects/attica/architecture-decisions, plan 08. Two accept requests drawn on paper as interleaved steps against one free dat...")</sub> it looks like it prevents**. That blocker on finding 5 is now clear |
| 2 | The [idempotency key](../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> is minted fresh on every call | `schedulingApi.js:27` returns `${prefix}-${crypto.randomUUID()}`; `:80` calls it inside `createRequest`'s body. 31 records against 29 requests is one row per call and no match ever | two clicks make two booking requests. A retry after a lost response makes a third. The server-side guard is correct and can never fire |
| 3 | The `version` columns guard nothing | incremented at `services.py:2189` and `2549`; set at `views.py:157`, `181`, `229` by reading the value in Python and writing it back. Nothing filters on an expected version | [optimistic concurrency control](../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> that is present, running, and defending nothing. The view paths are additionally racy |
| 4 | `select_for_update` is inert | 20 call sites in `services.py`; the engine is SQLite | the pessimistic locking the service layer is written as though it has does not exist |
| 5 | Five automatic transitions have no runner | four expiry commands plus the [outbox](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> dispatcher; no celery, cron or systemd unit in the repo | every transition a human does not push is dead. The outbox is drained by hand: 31 of 32 events are `sent` |
| 6 | The operational summary has no reader | `get_scheduling_ops_summary` returns `outbox_counts`, `dead_letter_count`, `recent_conflict_incidents`, `webhooks`, `constraints`, served at `views.py:391`. No caller in `frontend/src/`. No health route in the repo. Sentry silent unless `SENTRY_DSN` is set | the right instrument exists and reports the exact five things at risk. Everything is pull, nothing is push |
| 7 | Availability search is an N+1 | `search_availability` (`services.py:2399`) loops resources and queries slots per resource at `:2421`; `search_availability_enriched` over-fetches at `limit * 4` | about 19 queries at today's 18 resources, 101 at 100. Costs nothing yet |
| 8 | The hold clock runs between two different people | the provider's approval starts it; the organizer's publish ends it, five wizard screens later | an organizer is racing a timer somebody else started. The notification does say so |
| 9 | Zero conflict incidents have ever been recorded | `scheduling_bookingconflictincident` is empty, by `application_check` and by `db_constraint` alike | the instrument built to record a double-booking has never been asked the question |
| 10 | Publish is properly transactional | `events/views.py:501` wraps the draft status, the event upsert, the draft save and `finalize_draft_bookings` in one `transaction.atomic()` | nothing. This one is right |
| 11 | Scheduling's permission boundary is fully covered | zero of 35 view classes are unprotected; each declares `permission_classes` or inherits `BaseSchedulingAPIView`, which sets `IsAuthenticated` at `views.py:87` | nothing here. `AllowAny` as the global default remains a finding for other apps |

## Two corrections, so they are not re-derived

**Permissions.** An earlier count of "14 of 35 view classes" read explicit declarations and missed
inheritance. The effective coverage is complete inside `scheduling/`.

**The runners.** "Nothing runs the commands" is imprecise. Nothing runs them *automatically*, and a
person drains the [outbox](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> by hand when they notice. The gap is the person, not the mechanism.

## The measurements

Read from `backend/main/db.sqlite3` on 2026-08-28.

| What | Value |
|---|---|
| marketplace resources | 18 |
| availability slots | 2,602 across 195 days, 2026-02-21 to 2026-11-26 |
| slots per resource per day | about 1, materialized nine months ahead |
| booking requests | 29 |
| bookings | 2 |
| checkout sessions ever created | 0 |
| [outbox](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> events | 31 sent, 1 pending from 07:03 that day |
| dead letters | 0 |
| [idempotency](../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> records | 31 |
| booking conflict incidents | 0 |

The growth law is `slots ≈ resources × days ahead`, so a thousand resources at the same horizon is
about 145,000 rows. Row count is not this system's problem.

`psycopg2-binary==2.9.10` is already in `requirements.txt`. `DATABASES` carries no `OPTIONS` block,
so Django's 5-second SQLite lock [timeout](../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Timeout.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=146 "System design interview, chapter 9, Design a web crawler, Short timeout, A crawler gives each web server a maximal wait time and, when a host does not answer..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=362 "System design big archive, How to Debug a Slow API?, Set aggressive timeouts and retries on third-party calls such as Stripe or Google Maps, so one slow prov..."), [▶1](https://www.youtube.com/watch?v=2GAQVXGT_Zw&t=150s "Hussein Nasser, Frontend and Backends Timeouts, Connection Timeout, 2:30 to 5:00, The first of the timeouts a backend sets, before read, wait, usage and resp..."), [▶2](https://www.youtube.com/watch?v=SHkbPm1Wrno&t=3349s "Hello Interview, Networking Essentials for System Design Interviews, Timeouts, Backoff, and Retries, 55:49 to 1:00:15, Timeouts set on calls between services..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/14-payment-notification-and-a-timeout.md "Payment, notification, and a timeout, system-design/foundations, plan 14. The order service calls payment with httpx and a 2-second timeout; a card ending 00...")</sub> applies.

## Build order

Six slices, ordered by what each proves. Every one is cheap relative to the one after it.

**1. Prove or disprove finding 1 with a test.** Two organizers, one instant-mode resource, both
approved, read `capacity_reserved` between approval and publish. The cheapest thing in this walk
and it settles the most expensive finding.

**2. Make the [idempotency key](../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> stable per user intent rather than per call.** Frontend, a few lines.
Settles finding 2 and makes the duplicate-request and lost-response failures actually pass.

**3. Put the ops summary on a screen somebody opens.** One page, no infrastructure. Turns a day of
reading into a glance, and would have surfaced findings 5, 6 and 9 on its own.

**4. Decide runner against read-path expiry, then implement it once for all five commands.** The
deciding fact: must an expired hold free capacity when it expires, or when somebody next looks?
`hold_expires_at` is already stored and `models.py:287` already indexes `(status,
hold_expires_at)`, so the read-path option needs no new schema.

**5. Postgres.** Turns on the 20 inert `select_for_update` calls and makes finding 3's version
check implementable. The driver is already installed, so this is a settings change and a data
migration measured against 79 migration files across 17 apps.

**6. The N+1**, and not before about 100 active resources.

## Deliberately not built

| The machinery | Where it starts mattering |
|---|---|
| the N+1 fix | about 100 active resources, when a search page first fills |
| alerting that pushes rather than a page that is pulled | when somebody other than the author is on call |
| [read replicas](../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Replication.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=11 "System design interview, chapter 1, Database replication, Works the master and slave case: writes go to the master, reads to the more numerous slaves, and wh..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=94 "System design interview, chapter 6, Data replication and Consistency, Each key copied to N servers along the hash ring, then quorum consensus with numbers: w..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=220 "System design big archive, How MongoDB works?, A real replica set: one primary for writes, secondaries for reads and availability, and a secondary elected wh..."), [▶1](https://www.youtube.com/watch?v=jLEp1XI_L6Q&t=62s "Hayk Simonyan, Database Replication & Sharding Explained, Leader-Follower Replication, 1:02 to 1:28, One leader taking writes and followers copying it, befor..."), [▶2](https://www.youtube.com/watch?v=_1IKwnbscQU&t=360s "ByteByteGo, 7 Must-know Strategies to Scale Your Database, Database replication, 6:00 to 6:57, Replication as one of seven ways to scale a database, just bef..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/16-primary-replica-and-the-stale-read.md "Primary, replica, and the stale read, system-design/foundations, plan 16. A second PostgreSQL server streams a copy of the first and takes the reads, then is...")</sub>, sharding, [partitioning](../../../../../Obsidian/Information%20Technology/Database%20Systems/Sharding.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=28 "System design interview, chapter 1, Database scaling, Works sharding on a user table with 'user_id % 4' choosing one of four shards, then the sharding key, a..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=16 "Grokking the system design interview, section 14, Data partitioning, Four partitioning schemes (hash, list, round robin and composite), then joins, referenti..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=93 "System design interview, chapter 6, Data partition, A key-value store partitioned across eight servers with consistent hashing, so data spreads evenly and li..."), [▶1](https://www.youtube.com/watch?v=L521gizea4s&t=34s "Hello Interview, Sharding in System Design Interviews, Example, 0:34 to 3:35, The worked example that opens a long walk through how to shard and what it cost..."), [▶2](https://www.youtube.com/watch?v=_1IKwnbscQU&t=417s "ByteByteGo, 7 Must-know Strategies to Scale Your Database, Database sharding, 6:57 to 8:27, Sharding as the last of seven strategies, after indexing, views, ..."), [◆](../../../../../goal-setting/learning/projects/tms-mobility/system-design/plans/01-distributed-systems-primitives/plans/03-hash-tables-resize-problem.md "Hash Tables & the Modulo-Sharding Resize Problem, projects/tms-mobility/system-design/plans/01-distributed-systems-primitives, plan 03. Why sharding by modul...")</sub> | nowhere near. 2,602 rows |

## Still open

**2.1 The missing async primitive.** A scheduler process, a runner inside ASGI, read-path expiry, or
a runner for the [outbox](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> alone. Decided by whether an expired hold must free capacity at expiry or at
next look.

**3.1 Does an instant-mode approval reserve capacity anywhere?** Settled by slice 1's test, not by
more reading.

**3.2 Should a hold that reserves nothing exist at all?** Decided by whether a provider approving is
a commitment the organizer already made, or an offer they have yet to accept.

**4.2 Inject the four failures on SQLite or after Postgres?** Testing on SQLite measures the product
as it ships; testing on Postgres measures the design. Both are worth answering, in that order.

**6.1 A screen somebody opens, or something that pushes?** The screen is worth doing either way.

## Where this work belongs

**Not a new tree.** Two of the scopes that would own these findings already exist.

| Findings | Scope | State |
|---|---|---|
| 1, 2, 3, 4, 9 | `contention-and-holds` | named in `ideas/enhancing-create-event-end-to-end/THE-SCOPES.md`, not yet created |
| 5, and open decision 2.1 | `running-the-workers` | exists, 5 plans |
| 6 | `getting-it-out`, whose definition of done already includes a health route | exists |
| 7 | `performance-architecture` | not yet created, and it is a `not yet` anyway |
| 8, and open decision 3.2 | `contention-and-holds` | as above |

## Routes still out

| # | The ask | Where it returns |
|---|---|---|
| r1 | a two-lane illustrated map of the six flows | `artifacts/scenes/scheduling-process-flows/diagram-prompts.md` |
| r2 | paired UI and database evidence for the 30-minute hold | `runbook/driving-the-app/driving-the-booking-flow.md` |
| r3 | every wizard step in the runbook, UI and database paired | `runbook/driving-the-app/walking-the-event-wizard.md` |
