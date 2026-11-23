# 🧭 Scheduling process flows that hold

Walk: `/drip-walkthrough --system-designer`. Role file: `~/.claude/roles/system-designer.md`.
Opened 2026-08-28.

## Position

| Layer | Mark | The reason |
|---|---|---|
| **1 (current)**: what it must do, and what it must never get wrong | **needs a decision** | **six flows named; the quality targets are unwritten and the invariant list is not agreed** |
| **2 (current)**: the pieces, mapped to familiar primitives | **needs a decision** | **four real boundaries, and the primitive that handles slow work is declared but absent** |
| 3: one journey, end to end | needs a decision | **the state changes hands three times, and the middle stretch is a 30-minute clock running between two different people** |
| 4: now break it deliberately | needs a decision | **every defence is built and none has ever fired: 0 conflict incidents, 0 dead letters** |
| 5: scale, and what may degrade | not yet | the hottest read is one query per resource: about 19 queries at today's 18 resources, 101 at 100. Fix it when a search page fills, around 100 active resources |
| **6 (current)**: how you know it is working | **needs a decision** | **the ops summary reports exactly the five things this walk found at risk, and nothing reads it** |

No layers skipped. All six apply.

## What this walk is about

Every process flow in scheduling holds up under edge cases, and booking an artist, vendor or
location works the same way from the organizer's side whichever one it is.

## What the role pinned, read from the repo on 2026-08-28

**The database is SQLite.** `backend/main/main/settings.py`. Django's `select_for_update()` has no
effect on it, and `backend/main/scheduling/services.py` calls it 20 times.

**Transactions are already in use.** 17 `transaction.atomic` blocks in the same service module. This
is not a greenfield design.

**Endpoints are open by default.** `DEFAULT_PERMISSION_CLASSES` is `AllowAny`, and scheduling
declares `permission_classes` on 14 of its 35 view classes.

**Ten management commands exist and nothing runs them.** No celery, no cron, no systemd unit
anywhere in the repo. Among them: `expire_checkout_holds`, `expire_pending_booking_requests`,
`expire_draft_holds`, `dispatch_scheduling_outbox`, `run_outbox_worker`.

**There were no numbers.** No request rate or write rate is recorded anywhere. Table counts read
from `backend/main/db.sqlite3` on 2026-08-28: 2,602 availability slots, 29 booking requests, 2
bookings, 32 [outbox](../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> events, and **0 checkout sessions ever created**. That last one means the
instant-mode hold path has never run in this database.

**Postgres is one settings change away.** `psycopg2-binary==2.9.10` is already in
`requirements.txt`. `DATABASES` carries no `OPTIONS` block, so Django's SQLite defaults apply,
including its 5-second lock [timeout](../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Timeout.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=146 "System design interview, chapter 9, Design a web crawler, Short timeout, A crawler gives each web server a maximal wait time and, when a host does not answer..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=362 "System design big archive, How to Debug a Slow API?, Set aggressive timeouts and retries on third-party calls such as Stripe or Google Maps, so one slow prov..."), [▶1](https://www.youtube.com/watch?v=2GAQVXGT_Zw&t=150s "Hussein Nasser, Frontend and Backends Timeouts, Connection Timeout, 2:30 to 5:00, The first of the timeouts a backend sets, before read, wait, usage and resp..."), [▶2](https://www.youtube.com/watch?v=SHkbPm1Wrno&t=3349s "Hello Interview, Networking Essentials for System Design Interviews, Timeouts, Backoff, and Retries, 55:49 to 1:00:15, Timeouts set on calls between services..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/14-payment-notification-and-a-timeout.md "Payment, notification, and a timeout, system-design/foundations, plan 14. The order service calls payment with httpx and a 2-second timeout; a card ending 00...")</sub>.

## What already exists structurally

Four state machines in `scheduling/models.py`: `CheckoutSession` (4 states), `BookingRequest` (7),
`Booking` (8), `OutboxEvent` (5).

`AvailabilitySlot` carries a unique constraint on `(resource, start_at, end_at)` and a check
constraint `capacity_reserved <= capacity_total`. A `version` column sits on four models and is
incremented in two places with `F("version") + 1`. Nothing anywhere filters on it.

`IdempotencyRecord` is read and written in the service layer, unique per owner, endpoint and key.

`OutboxEvent` and `OutboxDeadLetter` are models with a dispatcher and a worker command.

## The layers

### 1. 🔍 What it must do, and what it must never get wrong  ← current

Mark: needs a decision. Six flow families are named from the four state machines on disk. What is
missing is the other two thirds of this layer: the quality targets, which nothing in the repo
records, and the invariant list, which nobody has agreed.

**The six flows.** Finding and holding time on a resource (`AvailabilitySlot` plus
`CheckoutSession`, 4 states). Asking and being answered (`BookingRequest`, 7 states). The booking
itself from hold to completion (`Booking`, 8 states). Changing or ending a booking after it is
confirmed (`Booking`'s cancelled, reschedule-pending and disputed branches). Telling the outside
world (`OutboxEvent`, 5 states, plus `WebhookTarget`). Judging it afterwards (`Review`).

**The version column is worse than unused.** It is incremented at `services.py:2189` and
`services.py:2549` with `F("version") + 1`, and set at `views.py:157`, `views.py:181` and
`views.py:229` with `version=<obj>.version + 1`, which reads the value in Python and writes it back.
Nothing anywhere filters on an expected version. Two concurrent edits through those view paths both
compute the same next number and both succeed.

- [ ] 1.1 the quality targets: availability, [latency](../../../../Obsidian/Information%20Technology/System%20Design/Scaling/Latency.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/ai-engineering/ai-engineering.pdf#page=784 "AI engineering, chapter 9, Inference performance metrics, Works latency as a distribution with numbers: ten time-to-first-token values whose mean of 390 ms i..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=36 "System design interview, chapter 2, Latency numbers every programmer should know, Jeff Dean's 2010 table of how long typical computer operations take, with i..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=358 "System design big archive, Latency vs. throughput, Latency as the delay per packet, what a user feels after clicking a button, set against throughput as the ..."), [▶1](https://www.youtube.com/watch?v=3JdQOExKtUY&t=129s "Hussein Nasser, Percentile Tail Latency Explained (95%, 99%), Calculating Percentile, 2:09 to 5:20, How a p95 or p99 is calculated from a set of request time..."), [▶2](https://www.youtube.com/watch?v=FqR5vESuKe0&t=63s "ByteByteGo, Latency Numbers Programmer Should Know: Crash Course System Design #1, Time Units, 1:03 to 2:50, The units the latency numbers are written in, be..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/22-prometheus-grafana-and-the-alert.md "Prometheus, Grafana, and the alert, system-design/foundations, plan 22. Every service gets a metrics endpoint and Grafana draws request rate, errors and p95 ...")</sub>, consistency, none of them written down
- [ ] 1.2 the invariant list, and which of them are non-negotiable
- [ ] 1.3 what actually defends the non-negotiable ones on SQLite

### 2. 🔍 The pieces, mapped to familiar primitives  ← current

Mark: needs a decision.

**Source 4's five primitives, against what is on disk.** Accepts requests: Django, 35 view classes
in scheduling. Owns state: one SQLite file. Handles slow work asynchronously: declared as
`OutboxEvent`, `OutboxDeadLetter` and ten management commands, and absent, because nothing runs
them. Makes hot reads fast: [Redis](../../../../Obsidian/Software/Redis.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=62 "System design interview, chapter 4, Design a rate limiter, High-level architecture, Works Redis as the counter store with its two commands: INCR adds one to ..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=318 "System design big archive, The life of a Redis query, Why an in-memory store can lose data on a restart, and Redis's two ways to persist it: the append-only ..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=97 "System design big archive, Redis vs Memcached, What Redis's data structures are good for: a hash to count clicks, a sorted set to rank and dedupe users, a bi..."), [▶1](https://www.youtube.com/watch?v=ZkwKyUZWkp4&t=0s "Hussein Nasser, Spin up Redis on Docker and learn basic commands, 0:00 to 9:47, Redis started in a Docker container and driven with its basic commands. Whole..."), [▶2](https://www.youtube.com/watch?v=z_NbVtbgBJw&t=0s "ByteByteGo, What Is Redis Really About? Why Is It So Popular?, Introduction to Redis, 0:00 to 2:36, What Redis is, before the chapters on persistence, scalin..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/17-redis-cache-aside-and-the-stale-price.md "Redis cache-aside, and the stale price, system-design/foundations, plan 17. Redis in Docker Compose holding a product price for 60 seconds, read with 'redis-...")</sub> is configured through `django_redis` on database 1, and scheduling
uses it for one thing only, [rate-limiting](../../../../Obsidian/Information%20Technology/System%20Design/APIs/Rate%20Limiter.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=55 "System design interview, chapter 4, Design a rate limiter, the algorithms, Works five algorithms with numbers: a token bucket of capacity 4 refilled 2 tokens..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=63 "System design interview, chapter 4, Design a rate limiter, the design, Counters kept in Redis, rules and the 429 response with its headers, then the distribu..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=7 "Grokking the system design interview, section 7, API rate limiter, Why a service limits rates: denial-of-service and brute-force attacks, misbehaving clients..."), [▶1](https://www.youtube.com/watch?v=YXkOdWBwqaA&t=188s "ByteByteGo, Rate Limiter System Design: Token Bucket, Leaky Bucket, Scaling, Token bucket algorithm, 3:08 to 4:33, The token bucket, reached after the fixed ..."), [▶2](https://www.youtube.com/watch?v=FsB_nRGdeLs&t=18s "Hayk Simonyan, API Security Explained: Rate Limiting, CORS, SQL Injection, CSRF, XSS & More, Rate Limiting, 0:18 to 2:39, Rate limiting as the first defence ..."), [◆](../../../../goal-setting/learning/projects/tms-mobility/system-design/plans/02-api-and-traffic-control/plans/03-rate-limiting.md "Rate Limiting, projects/tms-mobility/system-design/plans/02-api-and-traffic-control, plan 03. Token-bucket rate limiting keyed by user, for coupon abuse and ...")</sub> outbound [webhook](../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Webhook.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=-4Lid7tBr6Y&t=320s "Hussein Nasser, Webhooks Tutorial with Discord and Vanilla Javascript (fetch api), Example, 5:20 to 15:06, Sends messages to a Discord channel through its we..."), [▶2](https://www.youtube.com/watch?v=x_jjhcDrISk&t=90s "ByteByteGo, Top 3 Things You Should Know About Webhooks!, How webhooks work, 1:30 to 2:00, The mechanism, straight after the chapter on polling and long poll..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/20-providers-webhook-and-one-key.md "The providers, the webhook, and one key, system-design/foundations, plan 20. The fake payment provider calls back to the corner shop's payment service by web...")</sub> calls at `services.py:2917`. Availability
search is not cached. Tells you when it breaks: Sentry opt-in and silent when `SENTRY_DSN` is unset,
plus `AuditLog`, plus `BookingConflictIncident`.

**There are four real boundaries, not many.** Browser to Django, Django to SQLite, Django to Redis,
Django out to `WebhookTarget`. Everything else in `scheduling/` is a module call that cannot fail
independently and cannot be deployed separately. That shrinks what layer 4 has to break from
everything to four hops.

**`BookingConflictIncident` already records which defence caught a conflict.** Its `ConflictSource`
is `application_check` or `db_constraint`, raised at six and two sites respectively in
`services.py`. That is a purpose-built instrument on the invariant and it is unusually good for a
codebase at this stage.

**The permission boundary is fully covered inside scheduling.** `DEFAULT_PERMISSION_CLASSES` is
`AllowAny` globally, but zero of scheduling's 35 view classes are unprotected: each either declares
`permission_classes` itself or inherits `BaseSchedulingAPIView`, which sets `IsAuthenticated` at
`views.py:87`. The global default remains a finding for other apps, not for this one.

Round 1 was re-cut on `split` into five children, navigable by `next` and `parent`: what counts as a
real boundary, the five primitives against disk, the four boundaries, the two instruments, the
decision and its options.

- [ ] 2.1 the missing async primitive: give the commands a runner, or move the work into the
      request path

### 3. 🔍 One journey, end to end

Mark: needs a decision.

**The journey: an organizer books an artist.** State changes hands three times, each in a different
function and each triggered by a different person.

| Hop | What runs | What owns the state after |
|---|---|---|
| organizer sends the request, wizard route `step3` | `create_request`, `services.py:469` | `BookingRequest`, status `pending` |
| provider approves | `approve_request`, `services.py:794` | `CheckoutSession`, status `active`, `hold_expires_at` 30 minutes out |
| organizer publishes the event | `finalize_draft_bookings`, `services.py:1814`, called from `events/views.py:528` | `Booking`, via `create_booking` at `services.py:641`; the session goes `finalized` or `released` |

**The hold starts on approval only for instant-mode resources.** `approve_request` creates the
`CheckoutSession` inside an `if is_instant_mode:` branch at `services.py:789`. For every other
resource, approval starts no hold; the organizer reaches `StartCheckoutAPIView` and
`start_checkout_session` does it.

**The organizer is told.** The notification reads "A 30-minute checkout hold has started
automatically."

**A draft hold is the same window recorded on the request.** `approve_request` sets
`draft_hold_expires_at` on the `BookingRequest` alongside the session's own `hold_expires_at`, which
is what `expire_draft_holds` expires. That closes the question layer 3 opened.

**The finding the trace turned up: the instant-mode hold reserves nothing.** `_reserve_capacity`
(`services.py:369`) has exactly three callers: `create_booking` at 602, `start_checkout_session` at
1348, and `reschedule_booking` at 2163. The `CheckoutSession` built at `services.py:794` goes
through none of them, so an instant-mode approval starts a hold clock over capacity that was never
taken. Traced from the code and not yet run, so it needs a test before it is called a bug.

- [x] 3.1 does an instant-mode approval reserve capacity anywhere, proven by a test rather than
      by reading
- [x] 3.2 should a hold that reserves nothing exist at all: no, an instant hold now reserves
      like every other checkout path

### 4. 🔍 Now break it deliberately

Mark: needs a decision.

**The defences are built and exercised. What has never happened is a failure.** Read from
`db.sqlite3` on 2026-08-28: 31 [idempotency](../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> records against 29 booking requests, which is one record
per call and no match ever, because the client mints a fresh key every time. 31 of 32 [outbox](../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> events are `sent` and 1 is pending from 07:03 today, so the
dispatcher does run, by hand, via the runbook's drain-the-outbox recipe. Zero dead letters. **Zero
`BookingConflictIncident` rows, by either `application_check` or `db_constraint`.**

So the instrument built specifically to record a [double-booking](../../../../Obsidian/Information%20Technology/Concurrency/Race%20Condition.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=66 "System design interview, chapter 4, Design a rate limiter, Race condition, Works it with numbers: the counter in Redis is 3, two requests both read 3 before ..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Keeps two users from booking the same seat with a serializable transaction that reads the se..."), [▶1](https://www.youtube.com/watch?v=d8rmosXttTE&t=71s "Hello Interview, Concurrency in Low-level Design Interviews, Motivating Example, 1:11 to 3:23, The concrete case the rest of the video fixes, from a staff en..."), [▶2](https://www.youtube.com/watch?v=d8rmosXttTE&t=203s "Hello Interview, Concurrency in Low-level Design Interviews, Correctness: Check-Then-Act & Read-Modify-Write, 3:23 to 9:52, The two shapes most race conditio..."), [◆](../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/08-trace-the-race.md "Trace a two-actor race by hand, projects/attica/architecture-decisions, plan 08. Two accept requests drawn on paper as interleaved steps against one free dat...")</sub> has recorded nothing, which means
the defence it watches has never been put under load.

**Correction to how the dead arrows were stated earlier.** The commands are not broken and are not
unused. Nothing runs them *automatically*, and a person runs the outbox one by hand when they
notice. The gap is the person, not the mechanism.

**The four breaks against the six hops of layer 3's trace.**

| The break | Where it lands | What happens |
|---|---|---|
| duplicate the request | hop 2, Request to Book | **undefended.** `schedulingApi.js:80` calls `generateIdempotencyKey('request')` inside `createRequest`'s body, returning `request-${crypto.randomUUID()}`. Every call carries a new key, so two clicks make two `BookingRequest` rows |
| lose the response | hop 2 and hop 6 | **undefended, same cause.** The organizer retries and the retry carries a fresh key |
| kill the service halfway | hop 6, publish | **defended.** `events/views.py:501` wraps the draft status, the event upsert, the draft save and `finalize_draft_bookings` in one `transaction.atomic()` |
| delay the queue | hop 4 into hop 5 | the queue is a table and the delay is the normal state. Downstream `WebhookTarget` listeners never hear. One event is pending right now |

**The server-side idempotency is correct and the client defeats it.** `IdempotencyRecord` is unique
per owner, endpoint and key, and `create_request` raises `IdempotencyConflictError` when a key is
reused with a different payload. None of that can fire against a key that is never reused. A key
generated fresh per call is a random header.

- [ ] 4.1 make the idempotency key stable per user intent rather than per call, then re-run the
      duplicate and lost-response breaks
- [ ] 4.2 decide whether to inject them on SQLite, where the [row lock](../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> and the version check are
      inert, or after Postgres, where they are real

### 5. ⏳ Scale, and what may degrade

Mark: not yet. The number: about 100 active resources, when a search page first fills.

**Measured on 2026-08-28.** 18 marketplace resources, 2,602 availability slots across 195 days from
2026-02-21 to 2026-11-26. That is 144.6 slots per resource, or roughly **one slot per resource per
day, materialized nine months ahead**. The growth law is slots ≈ resources × days ahead, so a
thousand resources at the same horizon is about 145,000 rows and ten thousand is about 1.45 million.
Row count is not the problem.

**What gets hot first is availability search, and it is an N+1.** `search_availability`
(`services.py:2399`) runs one query for a page of resources, then loops and issues one slot query
per resource at `services.py:2421`. `search_availability_enriched` (`services.py:1938`) calls it
with `limit * 4` to allow for post-filtering, so the default page of 25 over-fetches to 100.

At 18 resources the page never fills and a search costs about 19 queries. **At 100 resources it is
101 queries, on every search.** The parent scope's performance goal is a page under ten queries.

**What is already right, and it is the reason each query is cheap.**
`materialize_availability_slots` writes the slots ahead of time instead of deriving them from rules
per request, and every index on the table starts with `resource_id`, which is exactly the shape the
loop queries in. This is the canon's precompute-inside-partitions shape and it is correctly chosen.

- [ ] 5.1 the N+1 is a `not yet`: it costs nothing at 18 resources. Name the resource count where
      it gets fixed and put it in the performance scope rather than here

### 6. 🔍 How you know it is working  ← current

Mark: needs a decision.

**The read surface is unusually complete.** `get_scheduling_ops_summary` returns `outbox_counts`,
`dead_letter_count`, `recent_conflict_incidents`, `webhooks` and `constraints`, served by
`SchedulingOpsSummaryAPIView` (`views.py:391`) behind `IsSchedulingAdmin`. Four more admin-only
viewsets expose the outbox, the dead letters and the conflict incidents directly.

**Those five fields are precisely the five things this walk found at risk.**

**Nothing reads it.** No caller anywhere in `frontend/src/`. There is no health route anywhere in
the repo. Sentry is opt-in through `SENTRY_DSN` and silent when unset.

**So everything is pull and nothing is push.** Anything can be found out, by someone who already
suspects something. Nothing causes the suspicion.

- [ ] 6.1 put the ops summary on a screen someone actually opens, or make something push when
      the numbers move

## The vocabulary

| Term | What it means | Where from |
|---|---|---|
| invariant | something the system is never allowed to let happen, no matter what order things arrive in or what fails | role file `[4]` |
| functional requirement | what the feature does, written as something a user would recognise | role file `[5]` |
| non-functional requirement | how well it has to do it: how often it is up, how fast it answers, how much it can take at once | role file `[5]` |
| [idempotency key](../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> | a value the client sends so that if the same request arrives twice, the second one is ignored instead of charging the card again | role file `[7,3]` |
| strong consistency | everyone who reads gets the answer the last write left, with no window where two readers disagree | role file `[7]` |
| [optimistic concurrency control](../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Locking.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Works a seat booking where the transaction reads seats 54, 55 and 56 of show 99 and takes a ..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=46 "System design big archive, A Cheatsheet on Database Performance, Pessimistic and optimistic locking named as the way to manage concurrency and contention, be..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=202 "System design big archive, How SQL Query Executes In A Database?, The lock manager inside the storage engine, which acquires the locks a query's plan needs."), [▶1](https://www.youtube.com/watch?v=nuBi2XbHH18&t=0s "Hussein Nasser, Row-Level Database Locks Explained - (Read vs Exclusive), 0:00 to 8:20, Row-level locks and the difference between a read lock and an exclusi..."), [▶2](https://www.youtube.com/watch?v=URwmzTeuHdk&t=1800s "Hussein Nasser, All Postgres Locks Explained ∣ A Deep Dive, FOR UPDATE, 30:00 to 33:00, The 'FOR UPDATE' row lock in Postgres, the first of four row-lock mod..."), [◆](../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/10-pessimistic-lock.md "Pessimistic locking: SELECT FOR UPDATE, projects/attica/architecture-decisions, plan 10. Works it on Attica: 'select_for_update()' on the availability read, ...")</sub> | let two writers proceed, and make the second one fail on write because the row changed under it | role file `[9]` |
| pessimistic locking | make the second writer wait at the door until the first one is finished | role file `[9]` |
| hold | time on a resource that is set aside for someone but not yet theirs, and that is supposed to be given back if they do not finish | minted by this walk |
| materialized slot | a bookable window written into the database ahead of time by a command, rather than worked out from the rules when somebody searches | minted by this walk |
| counter-proposal | the provider answering a booking request with different terms instead of yes or no, which puts the request back in front of the organizer | minted by this walk |

## Deferred machinery

| Layer | The machinery | The number where it starts mattering |
|---|---|---|

## Open decisions

| Layer | The options | The fact that picks between them |
|---|---|---|
| 4 | inject the four failures now, on SQLite · move to Postgres first, then inject | whether you want to know how the system behaves as it ships today, or how it behaves once the two inert defences are switched on. Testing on SQlite measures the product; testing on Postgres measures the design |
| 3 | start the hold at approval and show the organizer the clock · start it when the organizer next opens the wizard · do not hold at approval at all and re-check availability at publish | whether a provider approving is a commitment the organizer has already made, or an offer the organizer has yet to accept |
| 2 | a scheduler process that runs the ten commands · a runner inside the ASGI process · move expiry into the read path and compute it lazily · keep the [outbox](../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> dispatch as the only thing that gets a runner | whether an expired hold must free capacity for someone else at the moment it expires, or only at the moment somebody next looks. The read path is cheaper here than it sounds: `hold_expires_at` is already a stored column and `models.py:287` already indexes `(status, hold_expires_at)` |

## Routes

| # | Anchor | The ask | Return line | State |
|---|---|---|---|---|
| r2 | layer 2, piece 5, the hold-expiry decision | paired runbook coverage: UI screenshot and matching database rows at every state, starting with the 30-minute hold | `runbook/driving-the-app/driving-the-booking-flow.md` carrying a database pane per state, images under `runbook/images/booking/` | out |
| r1 | layer 1, the `draw` of the six flows | a two-lane illustrated map of the six flows with real database and human glyphs, then rendered | [the scheduling scene](artifacts/scenes/scheduling-process-flows/README.md): 14 prompts, 14 rendered, read in [the figure explainer](artifacts/scenes/scheduling-process-flows/figure-explainer.md) | back |

## Next step

Layer 2, re-cut into five children, layer 6, round 1. All six layers walked; `compile` is available. Layer 1 still carries three open items.
Route r1 is back: the six flows are drawn, checked and filed as [the scheduling scene](artifacts/scenes/scheduling-process-flows/README.md).
What the pictures showed that the ASCII did not: the dead transitions are not one failure but two, and they need
different fixes. Five are code nothing runs, which a supervisor would fix today. `Booking.expired` is a state no
code writes, which no runner can help. Rounds have been running too big: three splits so far, so cut to one chunk
per round from here.
