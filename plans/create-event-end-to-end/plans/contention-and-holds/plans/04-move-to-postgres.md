# 🐘 Move to PostgreSQL

## Recommended prompt (after run completes)

`/ingest-error-pattern --from-run-log`

## Table of contents

| Section | What is in it |
|---|---|
| [Position in the plan tree](#position-in-the-plan-tree) | fourth of seven, and what it makes true |
| [Quick context: where you are](#quick-context-where-you-are) | D6, and what the driver already being installed means |
| [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | the file that is about to stop being a file |
| [Considerations](#considerations) | runtime, prerequisites, known issues |
| [The claim](#the-claim) | one sentence |
| [Why this plan exists](#why-this-plan-exists) | correctness, not speed |
| [What happens (visual)](#what-happens-visual) | what the constraint refuses |
| [Illustrations](#illustrations) | the figure this makes renderable |
| [Description: what to build](#description-what-to-build) | the five things this produces |
| [Purpose and goal](#purpose-and-goal) | checkable outcomes |
| [Tasks](#tasks) | for Claude |
| [Instructions](#instructions) | for you, by hand |
| [The engagement gate](#the-engagement-gate) | pass and fail |
| [Outputs / Deliverables](#outputs--deliverables) | what exists afterwards |
| [Orchestration](#orchestration) | what to run and when |
| [References](#references) | code, by file and line |
| [Next step](#next-step) | plan 05 |
| [Recommended skill](#recommended-skill) | |
| [Error Matrix](#error-matrix) | empty until a run fills it |

## Position in the plan tree

Navigation: ⬅️ [03 Prove the hole](03-prove-the-hole.md) | 📋 [TOC](#table-of-contents) | [Next](#quick-context-where-you-are) ➡️

Scope: [contention and holds](../MASTER_PLAN.md). Fourth of seven.

**Waits on [02](02-settle-what-capacity-counts.md)**, because the exclusion constraint expresses
"no overlaps", which is the right invariant only under one reading of `capacity_total`.

**Waits on [03](03-prove-the-hole.md)**, which is its pair: 03 produces a test that fails, this plan
makes it pass. Without 03 there is no way to tell whether the constraint closed the hole or changed
the symptom.

**Unblocks [05](05-remove-what-does-not-defend.md).** The twenty `select_for_update` call sites and
the `version` columns cannot be judged on SQLite, where the first do nothing.

The one ordering that matters across the tree is the
[parent's running order](../../../MASTER_PLAN.md#running-order).

## Quick context: where you are

Navigation: ⬅️ [Position in the plan tree](#position-in-the-plan-tree) | 📋 [TOC](#table-of-contents) | [Next](#environment-facts-this-plan-depends-on) ➡️

**This plan takes D6**, from the programme's
[open decisions](../../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions).
The recommendation is yes, on correctness rather than speed, with the non-overlap invariant enforced
by a range exclusion constraint rather than only in Python.
[running-the-workers](../../running-the-workers/plans/01-take-the-execution-decision.md) already
records that D6 belongs to this scope.

**Half the work is already done and nobody did it deliberately.** `psycopg2-binary==2.9.10` sits in
`backend/main/requirements.txt` today. The driver is installed; only the settings and the data have
not moved.

**Row count is not the reason.** 2,602 availability slots across 195 days, roughly one per resource
per day, materialized nine months ahead. A thousand resources at the same horizon is about 145,000
rows, which SQLite would carry without complaint. This move is for the constraint and for the row
lock, not for the size.

**Three defences change state the moment the engine does.** The twenty `select_for_update` calls
start locking. The `version` columns become checkable against a real concurrent write. And an
exclusion constraint becomes expressible at all, because SQLite has no such thing.

## Environment facts this plan depends on

Navigation: ⬅️ [Quick context: where you are](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#considerations) ➡️

From [the environment overview](../../../../../environment/overview.md), which is the authority, and
which **this plan is required to rewrite** when it closes.

- **The database is SQLite at `backend/main/db.sqlite3`**, per
  [the access paths](../../../../../environment/overview.md#access-paths): one file, no server,
  committed to the repository, and showing as modified in `git status` whenever the app runs.
  **That last property is this plan's undo**: the current database can be restored with
  `git checkout backend/main/db.sqlite3`, which makes the rollback rehearsal in task 1.3 cheap.
- **`DATABASES` carries no `OPTIONS` block**, so Django's 5-second SQLite lock [timeout](../../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Timeout.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=146 "System design interview, chapter 9, Design a web crawler, Short timeout, A crawler gives each web server a maximal wait time and, when a host does not answer..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=362 "System design big archive, How to Debug a Slow API?, Set aggressive timeouts and retries on third-party calls such as Stripe or Google Maps, so one slow prov..."), [▶1](https://www.youtube.com/watch?v=2GAQVXGT_Zw&t=150s "Hussein Nasser, Frontend and Backends Timeouts, Connection Timeout, 2:30 to 5:00, The first of the timeouts a backend sets, before read, wait, usage and resp..."), [▶2](https://www.youtube.com/watch?v=SHkbPm1Wrno&t=3349s "Hello Interview, Networking Essentials for System Design Interviews, Timeouts, Backoff, and Retries, 55:49 to 1:00:15, Timeouts set on calls between services..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/14-payment-notification-and-a-timeout.md "Payment, notification, and a timeout, system-design/foundations, plan 14. The order service calls payment with httpx and a 2-second timeout; a card ending 00...")</sub> applies. That
  timeout stops mattering here and the reason it existed should be recorded before it goes.
- **[Redis](../../../../../../../Obsidian/Software/Redis.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=62 "System design interview, chapter 4, Design a rate limiter, High-level architecture, Works Redis as the counter store with its two commands: INCR adds one to ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=318 "System design big archive, The life of a Redis query, Why an in-memory store can lose data on a restart, and Redis's two ways to persist it: the append-only ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=97 "System design big archive, Redis vs Memcached, What Redis's data structures are good for: a hash to count clicks, a sorted set to rank and dedupe users, a bi..."), [▶1](https://www.youtube.com/watch?v=ZkwKyUZWkp4&t=0s "Hussein Nasser, Spin up Redis on Docker and learn basic commands, 0:00 to 9:47, Redis started in a Docker container and driven with its basic commands. Whole..."), [▶2](https://www.youtube.com/watch?v=z_NbVtbgBJw&t=0s "ByteByteGo, What Is Redis Really About? Why Is It So Popular?, Introduction to Redis, 0:00 to 2:36, What Redis is, before the chapters on persistence, scalin..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/17-redis-cache-aside-and-the-stale-price.md "Redis cache-aside, and the stale price, system-design/foundations, plan 17. Redis in Docker Compose holding a product price for 60 seconds, read with 'redis-...")</sub> is one server carrying two unrelated things**, the channel layer on the default logical
  database and the page [cache](../../../../../../../Obsidian/Information%20Technology/System%20Design/Caching/Cache.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=15 "System design interview, chapter 1, Cache, Walks one web request through a cache tier (check the cache, on a miss query the database and store the answer), t..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=15 "Grokking the system design interview, section 13, Caching, The three invalidation schemes (write-through, write-around and write-back), each with what it cos..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/ai-engineering/ai-engineering.pdf#page=871 "AI engineering, chapter 10, Step 4, Reduce latency with caches, Exact caching and semantic caching of model answers, how long to keep a query, and how a cach..."), [▶1](https://www.youtube.com/watch?v=dGAgxozNWFE&t=239s "ByteByteGo, Cache Systems Every Developer Should Know, Distributed and backend cache, 3:59 to 4:42, The shared cache that sits between services and the datab..."), [▶2](https://www.youtube.com/watch?v=RCdAGvtTYI0&t=97s "Hayk Simonyan, The Ultimate Guide to Caching and CDNs, Cache HIT, MISS, and Ratio, 1:37 to 2:09, Names a hit, a miss and the hit ratio that measures a cache...."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/10-the-nginx-cache.md "The nginx cache: MISS, then HIT, system-design/foundations, plan 10. An nginx cache answers the corner shop's catalogue page by itself on the second request,...")</sub> on database 1. Neither moves. Say so in the rewritten section, because
  "we moved the database" reads as though it did.
- **Running Attica is four processes started by hand.** After this plan there are five, because
  PostgreSQL is a server and SQLite was not. **That is the single biggest change to how this project
  is started**, and it belongs in the execution model, not only in access paths.
- **79 migration files across 17 apps.** The migration effort is measured against that number, not
  against the database.

## Considerations

Navigation: ⬅️ [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | 📋 [TOC](#table-of-contents) | [Next](#the-claim) ➡️

**Expected runtime.** Two days. Most of it is the by-hand migration and proving the app still works,
not writing the constraint.

**Prerequisites.** [02](02-settle-what-capacity-counts.md) and [03](03-prove-the-hole.md) closed.

**Known issues.** `python manage.py test` is not a green baseline: two named failures in
`events/tests.py`, established by [03](03-prove-the-hole.md) task 1.1. After this move, **any new
failure is a migration problem and the two known ones are not.** Have the names to hand or the run
is unreadable.

**The exclusion constraint needs an extension.** `btree_gist` must be installed in the database
before a constraint can mix an equality operator on `resource` with an overlap operator on a range.
Django provides `BtreeGistExtension` as a migration operation. A migration that omits it fails at
apply time with an operator-class error that does not name the extension.

## The claim

Navigation: ⬅️ [Considerations](#considerations) | 📋 [TOC](#table-of-contents) | [Next](#why-this-plan-exists) ➡️

**Two confirmed bookings that overlap on one resource cannot be written, whatever the application
code does.** The invariant stops being something checked and starts being something refused.

## Why this plan exists

Navigation: ⬅️ [The claim](#the-claim) | 📋 [TOC](#table-of-contents) | [Next](#what-happens-visual) ➡️

**The problem.** Every guard on the booking invariant today is application code, and one of them is
a lie: `select_for_update` appears twenty times in `services.py` and locks nothing, because the
engine has no row-level locking. A reader of that file sees a locked read and gets an unlocked one.

**Why a constraint rather than better application code.** Application checks fail in one specific
way: they are correct in the path that was written and absent from the path that was added later.
`BookingConflictIncident` already anticipates this by recording whether a conflict was caught by
`application_check` or by `db_constraint`, and it has never held a row of either kind. A constraint
in the database is enforced against every writer, including the management command nobody
remembered, the admin site that skips the service layer, and the migration written in two years.

**Why the admin site makes this urgent.** Per
[the Django admin site](../../../../../environment/django-admin/the-admin-site.md), its writes skip
the service layer entirely. So every application-level guard in `services.py` is already bypassable
by anybody with a staff account, today, through a supported interface.

**What this is not for.** Speed. Say so plainly in the commit message and in the environment
rewrite, because "we moved to PostgreSQL" reads as a scaling decision and this one is not.

## What happens (visual)

Navigation: ⬅️ [Why this plan exists](#why-this-plan-exists) | 📋 [TOC](#table-of-contents) | [Next](#illustrations) ➡️

```
  BEFORE                                  AFTER
  application checks only                 the database refuses

  service layer ──┐                       service layer ──┐
  admin site ─────┼──▶ writes             admin site ─────┼──▶ ✗ refused
  mgmt command ───┤    (unchecked)        mgmt command ───┤    by the constraint
  migration ──────┘                       migration ──────┘

  the constraint, on Booking:
     resource        EQUAL
     [start_at, end_at)   OVERLAPS
     where status in (confirmed, in_progress)

  resource 7   |=========|                 confirmed
  resource 7        |=========|            ✗ refused: overlaps
  resource 7                  |=====|      ✓ accepted: does not overlap
  resource 9        |=========|            ✓ accepted: different resource
  resource 7        |=========| cancelled  ✓ accepted: outside the condition
```

## Illustrations

Navigation: ⬅️ [What happens (visual)](#what-happens-visual) | 📋 [TOC](#table-of-contents) | [Next](#description-what-to-build) ➡️

The scope's map carries `Prompt 5 (Subject): The constraint that replaces three gates`, which draws
gates 1, 2 and 3 faded and struck through beside the new constraint. It is `[planned]` and **this is
the plan that makes it true**, so when this closes its mark moves to `[built]` and it is renderable.

The capstone changes too: the PostgreSQL cylinder is drawn on a dashed platform because the
component does not exist yet. After this plan, the platform is solid.

## Description: what to build

Navigation: ⬅️ [Illustrations](#illustrations) | 📋 [TOC](#table-of-contents) | [Next](#purpose-and-goal) ➡️

1. **A PostgreSQL instance** reachable from this machine, with its connection details recorded where
   `environment/` says such things live.
2. **`DATABASES` pointing at it**, with the credentials read from the environment rather than
   committed.
3. **The data moved**, verified by row counts per table against the SQLite originals.
4. **The exclusion constraint**, in a migration that installs `btree_gist` first, on `Booking`,
   conditioned on the statuses that mean a commitment.
5. **The rewritten `environment/` sections**: access paths, and the execution model, which now names
   five processes.

## Purpose and goal

Navigation: ⬅️ [Description: what to build](#description-what-to-build) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

Serves [objective 1](../MASTER_PLAN.md#objectives) and closes D6. Delivers the second half of
[Goal 1](../MASTER_PLAN.md#goals), the run that passes after the fix.

Checkable outcomes:

1. The app runs on PostgreSQL and one booking has been made through the browser end to end.
2. Every table's row count matches what SQLite held.
3. [03](03-prove-the-hole.md)'s test passes.
4. An attempt to write an overlapping confirmed booking is refused by the database, demonstrated
   directly in a shell, not only through the app.
5. `environment/` describes five processes and a server, and no longer describes one file.

## Tasks

Navigation: ⬅️ [Purpose and goal](#purpose-and-goal) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

For Claude to execute. Ask Claude to do these.

### 0. 🧭 Preflight: check this plan before working from it

- [ ] **Run the following prompt:** `/verify-plan @plans/create-event-end-to-end/plans/contention-and-holds/plans/04-move-to-postgres.md`

▶ **Next: [task 1.1](#1--make-the-move-reversible-before-making-it)**.

### 1. 🛟 Make the move reversible before making it

◀ **Needs: [task 0](#0--preflight-check-this-plan-before-working-from-it)**.

- [ ] **1.1 Record the current row counts, per table**
  ```bash
  cd /home/molef/Work/attica/backend/main && python3 -c "
  import sqlite3; c=sqlite3.connect('db.sqlite3')
  ts=[r[0] for r in c.execute(\"select name from sqlite_master where type='table' and name not like 'sqlite_%' order by name\")]
  for t in ts: print(f'{t}\t{c.execute(f\"select count(*) from {t}\").fetchone()[0]}')
  " | tee /tmp/attica-rowcounts-sqlite.tsv | tail -20
  ```
  - Produces: `/tmp/attica-rowcounts-sqlite.tsv`, one row per table.
  - Done when: the file exists and its line count matches the table count. **This is the only
    evidence the migration moved everything**, and it cannot be taken after the fact.

- [ ] **1.2 Commit the current database deliberately**
  - `git add backend/main/db.sqlite3 && git commit -m "Snapshot the SQLite database before the PostgreSQL move"`
  - Produces: a commit hash, written into this plan's notes.
  - Done when: `git log -1 --oneline -- backend/main/db.sqlite3` names it. The file is normally
    modified-in-place noise; this is the one time that property is useful.

- [ ] **1.3 Rehearse the rollback and prove it works**  [inferred]
  - Move the file aside, restore it from git, and confirm the app still starts:
    ```bash
    cd /home/molef/Work/attica
    mv backend/main/db.sqlite3 /tmp/db.sqlite3.rehearsal
    git checkout backend/main/db.sqlite3
    cd backend/main && source /home/molef/lobola/bin/activate && python manage.py check
    ```
  - Produces: `System check identified no issues`, and a restored file.
  - Done when: the check passes against the restored database. **A rollback nobody has run is a
    plan, not an undo**, and this one costs two minutes to prove.
  - ❌ If `git checkout` restores a database the app rejects, stop. The committed copy is not a
    usable snapshot and the whole rollback story needs rethinking before anything moves.

▶ **Next: [instruction 5](#5--stand-up-postgresql-and-point-the-app-at-it)**.

### 2. 🔨 Write the constraint

◀ **Needs: [instruction 5](#5--stand-up-postgresql-and-point-the-app-at-it)** done, so there is a
PostgreSQL database to apply a migration against.

- [ ] **2.1 Read [02](02-settle-what-capacity-counts.md)'s answer and confirm the constraint is right**
  - Produces: one line quoting what `capacity_total` counts and stating whether "no overlaps" is the
    correct invariant under it.
  - ❌ If [02](02-settle-what-capacity-counts.md) concluded that capacity counts people, **stop and
    do not write this constraint.** Two bookings sharing a large venue would be legitimate and the
    constraint would refuse them. Record the conflict and take it back to that plan.

- [ ] **2.2 Write the migration, extension first**
  - In `backend/main/scheduling/migrations/`. `BtreeGistExtension()` as the first operation, then
    `AddConstraint` on `Booking` with an `ExclusionConstraint` over `resource` (equality) and the
    `[start_at, end_at)` range (overlap), conditioned on the statuses that mean a live commitment.
  - Produces: one migration file.
  - Done when: `python manage.py makemigrations --check` is clean and the migration applies.
  - ❌ An operator-class error at apply time means `btree_gist` is missing. The error does not name
    the extension, which is why it is the first operation rather than an assumed prerequisite.

- [ ] **2.3 Decide which statuses the constraint covers, and write the reason**
  - `Booking.Status` has eight values. `confirmed` and `in_progress` clearly mean the resource is
    committed. `hold` is the open question, and it is the same question as D2a.
  - Produces: the status list in the migration, plus a line in [the ledger](../decisions-taken-here.md)
    saying which statuses are covered and why.
  - Done when: the reason names what would go wrong if `hold` were included and what would go wrong
    if it were left out.

- [ ] **2.4 Run [03](03-prove-the-hole.md)'s test and record the result**
  ```bash
  cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
  python manage.py test scheduling.tests -v 2 2>&1 | tail -30
  ```
  - Produces: the run output.
  - Done when: the test that failed in [03](03-prove-the-hole.md) now passes, **and the two known
    `events/tests.py` failures are still the only other failures.** A third failure is a migration
    problem.

▶ **Next: [instruction 6](#6--prove-the-constraint-refuses-something)**.

### 3. ✍️ Rewrite what the environment says

◀ **Needs: [instruction 6](#6--prove-the-constraint-refuses-something)**.

- [ ] **3.1 Rewrite the access paths section**
  - [The access paths](../../../../../environment/overview.md#access-paths) currently opens "The
    database is SQLite at `backend/main/db.sqlite3`. One file, no server." Every sentence of that is
    about to be false.
  - Produces: the rewritten section, naming the host, the port, where credentials come from, and
    explicitly that [Redis](../../../../../../../Obsidian/Software/Redis.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=62 "System design interview, chapter 4, Design a rate limiter, High-level architecture, Works Redis as the counter store with its two commands: INCR adds one to ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=318 "System design big archive, The life of a Redis query, Why an in-memory store can lose data on a restart, and Redis's two ways to persist it: the append-only ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=97 "System design big archive, Redis vs Memcached, What Redis's data structures are good for: a hash to count clicks, a sorted set to rank and dedupe users, a bi..."), [▶1](https://www.youtube.com/watch?v=ZkwKyUZWkp4&t=0s "Hussein Nasser, Spin up Redis on Docker and learn basic commands, 0:00 to 9:47, Redis started in a Docker container and driven with its basic commands. Whole..."), [▶2](https://www.youtube.com/watch?v=z_NbVtbgBJw&t=0s "ByteByteGo, What Is Redis Really About? Why Is It So Popular?, Introduction to Redis, 0:00 to 2:36, What Redis is, before the chapters on persistence, scalin..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/17-redis-cache-aside-and-the-stale-price.md "Redis cache-aside, and the stale price, system-design/foundations, plan 17. Redis in Docker Compose holding a product price for 60 seconds, read with 'redis-...")</sub> did not move.
  - Done when: it reads as though PostgreSQL had always been there. **No "used to be SQLite"**, per
    the documents-read-as-if-written-fresh rule.

- [ ] **3.2 Rewrite the execution model**
  - [The execution model](../../../../../environment/overview.md#execution-model) says four
    processes started by hand. It is five now.
  - Produces: the rewritten section with PostgreSQL in the start order, before the backend.
  - Done when: a reader following it from a cold terminal gets a working stack.

- [ ] **3.3 Add the provenance rows**
  - Produces: rows in [the provenance table](../../../../../environment/provenance.md) for both
    rewritten sections, dated, marked as verified rather than stated.
  - Done when: each row names how the fact was established, which for these two is "brought the
    stack up on it".

- [ ] **3.4 Fix the runbook recipes that name SQLite**
  ```bash
  cd /home/molef/Work/attica && grep -rn "sqlite\|db\.sqlite3" runbook/ | head -20
  ```
  - Produces: every hit either corrected or confirmed still accurate.
  - Done when: the grep returns nothing that is now wrong. **A runbook that names a database the
    project no longer has is worse than no runbook**, because it will be followed.

▶ **Next: [the engagement gate](#the-engagement-gate)**.

### Z. 🧹 Close out

- [ ] **Run the following prompt, if any run in this plan went red:** `/ingest-error-pattern --from-run-log`
- [ ] **Run the following prompt:** `/env-pulse` — the two rewritten sections need checking against reality
- [ ] **Run the following prompt:** `/sync-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`

## Instructions

Navigation: ⬅️ [Tasks](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#the-engagement-gate) ➡️

For you to follow manually. Do these yourself. These are the Definition of Done criteria that say
the migration is performed by hand and one booking is made end to end.

### 5. 🖥️ Stand up PostgreSQL and point the app at it

◀ **Needs: [task 1.3](#1--make-the-move-reversible-before-making-it)** done, so there is a proven
rollback before anything changes.

5.1 **Install or reach a PostgreSQL server**
   - This is WSL2. Either install locally (`sudo apt install postgresql`, then
     `sudo service postgresql start`) or run one in [Docker](../../../../../../../Obsidian/Software/Docker.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=349 "System design big archive, Docker vs Kubernetes, Works the path one app takes: code and dependencies written into a Dockerfile, built into a portable image, ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=265 "System design big archive, How does Docker Work?, The three parts: the client you type into, the host whose daemon manages images, containers, networks and v..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=401 "System design big archive, Virtualization vs. Containerization, Why a container starts in milliseconds and a VM in minutes: containers share the host kernel ..."), [▶1](https://www.youtube.com/watch?v=zJ6WbK9zFpI&t=1200s "KodeKloud, Learn Docker in 2 Hours: A Full Tutorial (2025), An introduction to Docker Commands, 20:00 to 42:06, The everyday Docker commands, after the overv..."), [▶2](https://www.youtube.com/watch?v=ZWReEReO2xE&t=465s "KodeKloud, What are Containers? Containerization Explained, Containers vs Virtual Machines, 7:45 to 9:34, Containers set against virtual machines, after the ..."), [◆](../../../../../../../goal-setting/learning/system-design/devops-and-deployment/plans/10-docker-from-zero.md "Docker from zero: a container is a process, system-design/devops-and-deployment, plan 10. Pull and run an image, publish a port, read its logs, then find the...")</sub> if Docker is reachable here.
   - Check it answers: `psql -h 127.0.0.1 -U postgres -c "select version();"`
   - Expected result: a version string.
   - ✅ Note the host, port, and how you started it. **Write down which of the two routes you took**,
     because the environment rewrite in task 3.2 has to name it.
   - ❌ `could not connect to server`: the service is not running. `sudo service postgresql status`.
     On WSL2 systemd may be absent, in which case `service` is the right verb and `systemctl` is not.

5.2 **Create the database and a role**
   ```bash
   sudo -u postgres psql -c "CREATE DATABASE attica;"
   sudo -u postgres psql -c "CREATE USER attica WITH PASSWORD '<choose one>';"
   sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE attica TO attica;"
   sudo -u postgres psql -d attica -c "GRANT ALL ON SCHEMA public TO attica;"
   ```
   - Expected result: `CREATE DATABASE`, `CREATE ROLE`, `GRANT`, `GRANT`.
   - ✅ The fourth line matters on PostgreSQL 15 and later, where database privileges no longer
     imply schema privileges. Without it, migrations fail with a permission error on `public`.
   - ❌ `role already exists`: fine, carry on. Note the password you are using.

5.3 **Point `DATABASES` at it, reading credentials from the environment**
   - Edit `backend/main/main/settings.py`. **Do not commit the password.**
   - Expected result: `python manage.py check` passes.
   - ✅ Continue.
   - ❌ `ModuleNotFoundError: psycopg2`: the driver is in `requirements.txt` but may not be
     installed in `/home/molef/lobola`. `pip install -r requirements.txt` inside the activated
     environment.

5.4 **Migrate and load the data**
   ```bash
   cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
   python manage.py migrate
   ```
   - Then move the data across, by `dumpdata`/`loaddata` or by a direct copy, whichever you choose.
   - Expected result: migrations apply cleanly.
   - ✅ Then compare row counts against `/tmp/attica-rowcounts-sqlite.tsv` from task 1.1, table by
     table. **Any table that differs is the finding**, and a difference of zero rows in a table that
     had zero is not a success.
   - ❌ An integrity error during load usually means ordering: content types and permissions want
     excluding from the dump. Note the exact error text rather than "loaddata failed".

▶ **Next: [task 2.1](#2--write-the-constraint)**.

### 6. 🖥️ Prove the constraint refuses something

◀ **Needs: [task 2.4](#2--write-the-constraint)** done, so the constraint exists.

6.1 **Try to write an overlapping booking directly, bypassing the service layer**
   ```bash
   cd /home/molef/Work/attica/backend/main && source /home/molef/lobola/bin/activate
   python manage.py shell
   ```
   Then, in the shell, create two `Booking` rows on the same resource with overlapping
   `start_at`/`end_at` and status `confirmed`, saving each.
   - Expected result: the second `save()` raises `IntegrityError`.
   - ✅ **This is the deliverable of this instruction.** Copy the exception text into the ledger. It
     is the first time in this project's life that the database has refused a [double booking](../../../../../../../Obsidian/Information%20Technology/Concurrency/Race%20Condition.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=66 "System design interview, chapter 4, Design a rate limiter, Race condition, Works it with numbers: the counter in Redis is 3, two requests both read 3 before ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Keeps two users from booking the same seat with a serializable transaction that reads the se..."), [▶1](https://www.youtube.com/watch?v=d8rmosXttTE&t=71s "Hello Interview, Concurrency in Low-level Design Interviews, Motivating Example, 1:11 to 3:23, The concrete case the rest of the video fixes, from a staff en..."), [▶2](https://www.youtube.com/watch?v=d8rmosXttTE&t=203s "Hello Interview, Concurrency in Low-level Design Interviews, Correctness: Check-Then-Act & Read-Modify-Write, 3:23 to 9:52, The two shapes most race conditio..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/08-trace-the-race.md "Trace a two-actor race by hand, projects/attica/architecture-decisions, plan 08. Two accept requests drawn on paper as interleaved steps against one free dat...")</sub>, and
     the message is what a future reader will search for.
   - ❌ Both saves succeed: the constraint is not doing what it says. Check that the migration
     applied (`python manage.py showmigrations scheduling | tail`) and that the statuses you used
     are inside the constraint's condition from task 2.3.

6.2 **Make one booking end to end through the browser**
   - Bring the stack up per
     [Stack § 1](../../../../../runbook/running-the-web-app/bringing-the-stack-up.md#1-bring-the-whole-stack-up),
     with PostgreSQL running first now.
   - Walk [Booking § 4](../../../../../runbook/driving-the-app/driving-the-booking-flow.md#4-walk-the-whole-happy-path).
   - Expected result: a booking exists and the organizer sees it.
   - ✅ Screenshot the confirmation and save it under `runbook/images/booking/`. This is the
     Definition of Done criterion that says the stack works, and a passing test suite is not a
     substitute for it.
   - ❌ Anything fails that worked on SQLite: that is a migration problem, not a scheduling one.
     Record what and where before fixing it, because it is the most useful output this instruction
     can produce.

▶ **Next: [task 3.1](#3--rewrite-what-the-environment-says)**.

## The engagement gate

Navigation: ⬅️ [Instructions](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#outputs--deliverables) ➡️

> This is the plan that changes what "running Attica" means. Everything downstream reads
> `environment/` to find out how, and a rewrite that lags the move is how the next session loses a
> day.

**Pass**

- Row counts match, table by table, against the pre-migration record
- [03](03-prove-the-hole.md)'s test passes, and the only other failures are the two known ones
- An overlapping confirmed booking has been refused in a shell, with the error text recorded
- One booking has been made end to end in a browser, screenshotted
- `environment/` access paths and execution model both rewritten, with provenance rows
- No runbook recipe still names SQLite as the database

**Fail**

- The constraint was written before [02](02-settle-what-capacity-counts.md) answered what capacity
  counts
- The rollback was never rehearsed
- Row counts were compared in aggregate rather than per table

**Partial pass.** If PostgreSQL can only be reached through [Docker](../../../../../../../Obsidian/Software/Docker.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=349 "System design big archive, Docker vs Kubernetes, Works the path one app takes: code and dependencies written into a Dockerfile, built into a portable image, ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=265 "System design big archive, How does Docker Work?, The three parts: the client you type into, the host whose daemon manages images, containers, networks and v..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=401 "System design big archive, Virtualization vs. Containerization, Why a container starts in milliseconds and a VM in minutes: containers share the host kernel ..."), [▶1](https://www.youtube.com/watch?v=zJ6WbK9zFpI&t=1200s "KodeKloud, Learn Docker in 2 Hours: A Full Tutorial (2025), An introduction to Docker Commands, 20:00 to 42:06, The everyday Docker commands, after the overv..."), [▶2](https://www.youtube.com/watch?v=ZWReEReO2xE&t=465s "KodeKloud, What are Containers? Containerization Explained, Containers vs Virtual Machines, 7:45 to 9:34, Containers set against virtual machines, after the ..."), [◆](../../../../../../../goal-setting/learning/system-design/devops-and-deployment/plans/10-docker-from-zero.md "Docker from zero: a container is a process, system-design/devops-and-deployment, plan 10. Pull and run an image, publish a port, read its logs, then find the...")</sub> rather than installed locally,
that is a complete answer; record which, because it changes what a cold start looks like.

## Outputs / Deliverables

Navigation: ⬅️ [The engagement gate](#the-engagement-gate) | 📋 [TOC](#table-of-contents) | [Next](#orchestration) ➡️

| What | Where |
|---|---|
| the pre-migration row counts | `/tmp/attica-rowcounts-sqlite.tsv`, quoted into the ledger |
| the snapshot commit | `git log -- backend/main/db.sqlite3` |
| the exclusion constraint | `backend/main/scheduling/migrations/` |
| the refusal's error text | [the scope's decision ledger](../decisions-taken-here.md) |
| what running Attica means now | [environment overview](../../../../../environment/overview.md) |
| one booking, made in a browser | `runbook/images/booking/` |

## Orchestration

Navigation: ⬅️ [Outputs / Deliverables](#outputs--deliverables) | 📋 [TOC](#table-of-contents) | [Next](#references) ➡️

| Command | Triggered by | Outcome |
|---|---|---|
| `/verify-plan` | [task 0](#0--preflight-check-this-plan-before-working-from-it) | this plan is checked before it is worked from |
| `/env-pulse` | [task Z](#z--close-out) | the two rewritten sections are checked against reality |
| `/runbook-pulse` | after [task 3.4](#3--rewrite-what-the-environment-says) | the corrected recipes are checked |
| `/ingest-error-pattern --from-run-log` | [task Z](#z--close-out) | the Error [Matrix](../../../../../../../Obsidian/Mathematics/Linear%20Algebra/Matrix.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/linear-algebra/linear-algebra-textbook.pdf#page=39 "Linear algebra textbook, section 1.3, Matrix notation, then the row-by-column product worked on a 2 by 3 times a 3 by 4 matrix (Example 5, page 43)."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/mathematics-for-machine-learning.pdf#page=28 "Mathematics for machine learning, section 2.2, Matrix addition and multiplication, inverse and transpose, and a system of linear equations written compactly ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/deep-learning-textbook.pdf#page=50 "Deep learning textbook, section 2.2, The matrix product, the element-wise product and its properties, as deep learning uses them."), [▶1](https://www.youtube.com/watch?v=QtAZsWseIKk&t=511s "tilestats, Matrices and matrix operations for beginners 1/2, Matrix multiplication, 8:31 to 12:27, Matrix multiplication for beginners, followed in the next ..."), [▶2](https://www.youtube.com/watch?v=kYB8IZa5AuE&t=212s "3Blue1Brown, Linear transformations and matrices (Essence of linear algebra, chapter 3), Basis vectors and matrices, 3:32 to 6:18, A matrix read as where the..."), [◆](../../../../../../../goal-setting/learning/deep-learning/transformers/textbook/03-multiply-two-matrices-row-by-column.md "Multiply two matrices row by column and say why the order matters, deep-learning/transformers, chapter 03. The same two matrices multiplied in both orders, t...")</sub> stops being empty |
| `/sync-plan-tree` | [task Z](#z--close-out) | the scope's status comes current |

## References

Navigation: ⬅️ [Orchestration](#orchestration) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| What | Where |
|---|---|
| the driver, already installed | `backend/main/requirements.txt` |
| the engine to change | `backend/main/main/settings.py`, `DATABASES` |
| the model the constraint goes on | `backend/main/scheduling/models.py:396`, `Booking` |
| its time fields and status | `start_at`, `end_at`, `status` on that model |
| the check constraint that stays | `backend/main/scheduling/models.py:232` |
| the twenty calls that start working | `backend/main/scheduling/services.py`, `select_for_update` |
| D6's programme entry | [where we landed](../../../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions) |

## Next step

Navigation: ⬅️ [References](#references) | 📋 [TOC](#table-of-contents) | [Next](#recommended-skill) ➡️

[05 Remove what does not defend](05-remove-what-does-not-defend.md) judges the twenty
`select_for_update` sites and the `version` columns now that both can actually work.

## Recommended skill

▶ — custom; no skill fits. A [database migration](../../../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Schema.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=256 "System design interview, chapter 15, Metadata database, Works a real schema: Google Drive's metadata tables (user, device, namespace, file, file version and ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/systems-analysis-and-design.pdf#page=445 "Systems analysis and design, chapter 11, Moving from logical to physical data models, The steps that turn a diagram into a schema: entities to tables, attrib..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=20 "Grokking the system design interview, section 16.3, Differences: SQL vs. NoSQL, A relational schema is fixed before data goes in and costly to change, agains..."), [▶1](https://www.youtube.com/watch?v=TUcPS6dsWx4&t=1034s "Hello Interview, Data Modeling in System Design Interviews, Entities, Keys, & Relationships, 17:14 to 21:31, Laying out the entities, their keys and the rela..."), [▶2](https://www.youtube.com/watch?v=t7diJPGxCGo&t=671s "BugBytes, Django ORM Deep Dive - Models, Migrations and Admin UI Integration, Migrations in Django to apply database changes, 11:11 to 15:31, Django migratio..."), [◆](../../../../../../../goal-setting/learning/ai-engineering/one-business-end-to-end/plans/06-the-ddl-written-and-run.md "The DDL written and run, with CHECK constraints encoding the three kinds of till row, ai-engineering/one-business-end-to-end, plan 06. Works it on the shop: ...")</sub> with a by-hand data move and an environment rewrite
is project-specific work, and a skill that half-fits would cost more than it saves.
   also: `/env-pulse` after task 3, which is in the close out already.

## Error Matrix

Navigation: ⬅️ [Recommended skill](#recommended-skill) | 📋 [TOC](#table-of-contents)

### From global catalog

Empty. Populated by `/ingest-error-pattern` when a run here hits something already catalogued in
`~/.claude/GLOBAL_ERROR_CATALOG.md`.

### From project catalog

Empty. Populated by `/ingest-error-pattern --from-run-log` after a red run in this plan.
