# 🧪 Running the tests

Two suites, with different prerequisites. The browser suite needs a running backend and a seeded
fixture; the backend suites do not.

## Contents

- [1. Run the Playwright suite](#1-run-the-playwright-suite)
- [2. Run the Django and pytest suites](#2-run-the-django-and-pytest-suites)
- [3. Read a `test.fail` result correctly](#3-read-a-testfail-result-correctly)

## 1. Run the Playwright suite

Navigation: 📋 [Contents](#contents) | [Next](#2-run-the-django-and-pytest-suites) ➡️

`ran 2026-11-22 on branch loop/bugs`

The suite assumes the backend is already up on `:8000` and the deterministic fixture is seeded. It
starts Vite itself, so do not start the frontend by hand first.

**Once per setup, or whenever the database is reset**

```bash
source /home/molef/lobola/bin/activate
cd /home/molef/Work/attica/backend/main
python manage.py seed_e2e
```

Creates `e2e-organizer` / `E2eOrganizerPass!23`.

**Then, with the backend running**

```bash
cd /home/molef/Work/attica/frontend
npm run test:e2e -- --output=/tmp/attica-e2e   # headless, with results kept out of the repository
npm run test:e2e:ui       # the interactive Playwright UI
```

✅ The run completes and reports passes. Some of them pass *because they failed*: see
[recipe 3](#3-read-a-testfail-result-correctly).

❌ Everything fails at login: the backend is not on `:8000`, or `seed_e2e` has not run against the
current database.

❌ Playwright cannot reach the app: something else is already on the port Vite wants. Free it rather
than letting Vite pick another, since the suite expects the default.

## 2. Run the Django and pytest suites

Navigation: ⬅️ [1. Run the Playwright suite](#1-run-the-playwright-suite) | 📋 [Contents](#contents) | [Next](#3-read-a-testfail-result-correctly) ➡️

`ran 2026-11-22 on branch loop/bugs`

**Use the Django runner. There is no working pytest here**, whatever `CLAUDE.md` says; see the
fold below.

```bash
source /home/molef/lobola/bin/activate
cd /home/molef/Work/attica/backend/main
python manage.py test
```

✅ Real output, 2026-11-22, trimmed:

```
Found 86 test(s).
Ran 86 tests in 42.362s
OK
```

❌ `staticfiles.W004` about `frontend/dist` is a warning from a checkout where the frontend has not
been built. It does not fail the suite.

❌ `RuntimeWarning: DateTimeField Event.created_at received a naive datetime` appears several times
and is noise, not a failure. `Event` sets naive defaults while `USE_TZ` is on.

❌ `ConnectionRefusedError` during a test that touches the [cache](../../../../Obsidian/Information%20Technology/System%20Design/Caching/Cache.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/computer-networking-a-top-down-approach.pdf#page=140 "Computer networking: a top-down approach, section 2.2.5, Web caching, A web cache, or proxy server, in front of an institution's 15 Mbps access link worked w..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=15 "System design interview, chapter 1, Cache, Walks one web request through a cache tier (check the cache, on a miss query the database and store the answer), t..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=15 "Grokking the system design interview, section 13, Caching, The three invalidation schemes (write-through, write-around and write-back), each with what it cos..."), [▶1](https://www.youtube.com/watch?v=dGAgxozNWFE&t=239s "ByteByteGo, Cache Systems Every Developer Should Know, Distributed and backend cache, 3:59 to 4:42, The shared cache that sits between services and the datab..."), [▶2](https://www.youtube.com/watch?v=RCdAGvtTYI0&t=97s "Hayk Simonyan, The Ultimate Guide to Caching and CDNs, Cache HIT, MISS, and Ratio, 1:37 to 2:09, Names a hit, a miss and the hit ratio that measures a cache...."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/10-the-nginx-cache.md "The nginx cache: MISS, then HIT, system-design/foundations, plan 10. An nginx cache answers the corner shop's catalogue page by itself on the second request,...")</sub> or the channel layer means [Redis](../../../../Obsidian/Software/Redis.md#where-to-learn-this)<sub>[1](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=62 "System design interview, chapter 4, Design a rate limiter, High-level architecture, Works Redis as the counter store with its two commands: INCR adds one to ..."), [2](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=318 "System design big archive, The life of a Redis query, Why an in-memory store can lose data on a restart, and Redis's two ways to persist it: the append-only ..."), [3](../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=97 "System design big archive, Redis vs Memcached, What Redis's data structures are good for: a hash to count clicks, a sorted set to rank and dedupe users, a bi..."), [▶1](https://www.youtube.com/watch?v=ZkwKyUZWkp4&t=0s "Hussein Nasser, Spin up Redis on Docker and learn basic commands, 0:00 to 9:47, Redis started in a Docker container and driven with its basic commands. Whole..."), [▶2](https://www.youtube.com/watch?v=z_NbVtbgBJw&t=0s "ByteByteGo, What Is Redis Really About? Why Is It So Popular?, Introduction to Redis, 0:00 to 2:36, What Redis is, before the chapters on persistence, scalin..."), [◆](../../../../goal-setting/learning/system-design/foundations/plans/17-redis-cache-aside-and-the-stale-price.md "Redis cache-aside, and the stale price, system-design/foundations, plan 17. Redis in Docker Compose holding a product price for 60 seconds, read with 'redis-...")</sub> is
not running. Start it: [Stack § 1](../running-the-web-app/bringing-the-stack-up.md#1-bring-the-whole-stack-up).

This suite needs neither the frontend nor Daphne. It builds and destroys its own test database, so
it does not touch `db.sqlite3`.

<details>
<summary><b>Why <code>pytest</code> does not work, and what happens if you try</b></summary>

`pytest` is not installed in `/home/molef/lobola`, not in `backend/venv`, and not listed in
`backend/main/requirements.txt`. The only `pytest` on the PATH is `/usr/bin/pytest`, the system one,
which has no Django. Running it gives:

```
ERROR collecting main/test_urls_cli.py
ERROR collecting scheduling/test_urls.py
E   ModuleNotFoundError: No module named 'django'
Interrupted: 2 errors during collection
```

There is also no `pytest.ini`, `setup.cfg`, `tox.ini` or `pyproject.toml` configuring it.

**And the two files it tries to collect are not tests.** `main/test_urls_cli.py` and
`scheduling/test_urls.py` are minimal URL configuration modules that happen to start with `test_`.
So even with pytest installed, collection would fail until it is told to ignore them.

Installing pytest is a real change, not a fix to this recipe. Until someone does it and adds the
ignore rules, `python manage.py test` is the only suite.
</details>

## 3. Read a `test.fail` result correctly

Navigation: ⬅️ [2. Run the Django and pytest suites](#2-run-the-django-and-pytest-suites) | 📋 [Contents](#contents)

`ran 2026-11-22 on branch loop/bugs`

Two Playwright tests are marked `test.fail(...)`. They document **known missing behaviour**:
autosave and the unsaved-changes prompt.

**They pass today because they fail.** That is the point. Each one is a defect written down as an
executable claim.

✅ A `test.fail` test reporting pass means the invariant is still broken, as expected.

❌ A `test.fail` test reporting **fail** means the invariant now holds and somebody fixed it. That is
good news that looks like bad news. Flip the marker from `test.fail` to `test` in the same change
that fixed it, or the next person will read the red as a regression.

**How to read each line of the output**

Playwright prints `✘` for every test that failed, including the ones expected to fail, so the mark
alone proves nothing. Read the mark together with the `failed` list at the bottom of the run.

| What the run shows | What happened | What to do |
|---|---|---|
| `✓` on a plain `test` | the behaviour works | nothing |
| `✘` on a `test.fail`, absent from the `failed` list | the defect is still there | nothing |
| in the `failed` list with `Expected to fail, but passed` | the behaviour now works | change `test.fail` to `test` |
| in the `failed` list with `Test timeout` | the test never reached its check, so it says nothing about the defect | fix the test first |

**The suite's real results**

Run on 2026-11-22 from branch `loop/bugs`, against a copy of the database. The totals were 21 passed,
0 failed and 1 skipped, and the run exited 0.

| Tests | Result | What it means |
|---|---|---|
| login helper and the create-draft happy path (2) | passed | the browser tests are logged in as `e2e-organizer` |
| past start refused, and the reason shown on the review page (2) | passed | publish answers 400 and the draft stays a draft |
| negative price, oversized upload, publishing twice (3) | passed | each is refused or reuses the same event |
| autosaves within 2 seconds of typing | failed as expected | no autosave exists: both saved name fields are empty 2.5 seconds after typing |
| prompts before discarding changes on step3 | failed as expected | no file in `frontend/src` registers a leave-page guard |
| provider dashboards survive a reload (4) | passed | no failed request, and a real provider's counts match the API |
| each of the five roles reaches its dashboard (5) | passed | login through the form, with no failed request |
| step 4 keeps the chosen address, and review shows step 1 (3) | passed | a late location lookup no longer replaces a pick |
| create-event friction measurement | skipped | runs only when launched by `run-measurement.py` |

**What this suite has caught**

| Symptom | Cause | Fix |
|---|---|---|
| Every browser test behaves as logged out | the helper wrote `localStorage.authTokens`, and `AuthProvider` reads `tokens` | the helper writes `tokens`, 2026-11-22 |
| `Expected to fail, but passed` on publishing twice | publish already reused the event, so the marker was stale | the marker became `test`, 2026-11-22 |
| The negative-price test "failed as expected" whatever the code did | it posted to `/api/events/`, which answers 405 | it posts to `/api/events/events/`, 2026-11-22 |
| The autosave test timed out before checking anything | the wizard's labels have no `htmlFor`, so `getByLabel` found nothing | it finds the field by its `name`, 2026-11-22 |

<details>
<summary><b>Why write a test that is expected to fail</b></summary>

A defect described in prose gets forgotten and argued about. A defect described as a failing
assertion cannot be: it is checked on every run, and the moment it stops being true the suite says
so. The cost is one confusing line of output, and the marker is what makes it unambiguous.
</details>
