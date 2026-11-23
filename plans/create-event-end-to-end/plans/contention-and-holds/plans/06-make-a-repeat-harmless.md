# 🔁 Make a repeat harmless

## Recommended prompt (after run completes)

`/ingest-error-pattern --from-run-log`

## Table of contents

| Section | What is in it |
|---|---|
| [Position in the plan tree](#position-in-the-plan-tree) | sixth of seven, and free to run early |
| [Quick context: where you are](#quick-context-where-you-are) | one function, eight call sites |
| [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | the two access paths |
| [Considerations](#considerations) | runtime, prerequisites, known issues |
| [The claim](#the-claim) | one sentence |
| [Why this plan exists](#why-this-plan-exists) | what a per-call key does and does not catch |
| [What happens (visual)](#what-happens-visual) | three ways a request arrives twice |
| [Illustrations](#illustrations) | the gate this turns green |
| [Description: what to build](#description-what-to-build) | the four things this produces |
| [Purpose and goal](#purpose-and-goal) | checkable outcomes |
| [Tasks](#tasks) | for Claude |
| [Instructions](#instructions) | for you, by hand |
| [The engagement gate](#the-engagement-gate) | pass and fail |
| [Outputs / Deliverables](#outputs--deliverables) | what exists afterwards |
| [Orchestration](#orchestration) | what to run and when |
| [References](#references) | code, by file and line |
| [Next step](#next-step) | plan 07 |
| [Recommended skill](#recommended-skill) | |
| [Error Matrix](#error-matrix) | empty until a run fills it |

## Position in the plan tree

Navigation: ⬅️ [05 Remove what does not defend](05-remove-what-does-not-defend.md) | 📋 [TOC](#table-of-contents) | [Next](#quick-context-where-you-are) ➡️

Scope: [contention and holds](../MASTER_PLAN.md). Sixth of seven.

**Waits on nothing.** It is entirely frontend plus a test, it does not touch the database engine,
and it can run at any point after [01](01-settle-what-a-hold-is.md). It is numbered sixth because
that is where it sits in the folder, not because it is blocked.

**Worth doing early if [04](04-move-to-postgres.md) stalls**, because it is the one plan in this
scope that delivers a working defence without needing PostgreSQL.

The one ordering that matters across the tree is the
[parent's running order](../../../MASTER_PLAN.md#running-order).

## Quick context: where you are

Navigation: ⬅️ [Position in the plan tree](#position-in-the-plan-tree) | 📋 [TOC](#table-of-contents) | [Next](#environment-facts-this-plan-depends-on) ➡️

**One function generates every idempotency key in the app, and it generates a new one each time.**

```js
// frontend/src/api/schedulingApi.js:27
const generateIdempotencyKey = (prefix = 'scheduling') => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};
```

It is called from **seven places**, each inside the body of the request it belongs to, so the key is
minted at the moment of sending: `request` (`:80`), `checkout-start` (`:106`), `checkout-refresh`
(`:118`), `checkout-mock-deposit` (`:130`), `checkout-release` (`:142`), `booking` (`:154`) and
`withdraw` (`:313`).

**An eighth place uses a different scheme.** `frontend/src/components/chat/BidModal.jsx:26` sends
`bid-${Date.now()}`, which collides for two clicks in the same millisecond and fails to match for two
clicks a second apart. It is broken in both directions at once.

**The server side is correct and unreachable.** `IdempotencyRecord` is unique per owner, endpoint and
key, and `create_request` raises `IdempotencyConflictError` when a key returns with a different
payload. 31 records against 29 booking requests is one row written per call and no match, ever.

## Environment facts this plan depends on

Navigation: ⬅️ [Quick context: where you are](#quick-context-where-you-are) | 📋 [TOC](#table-of-contents) | [Next](#considerations) ➡️

From [the environment overview](../../../../../environment/overview.md), which is the authority.

- **Two [HTTP](../../../../../../../Obsidian/Information%20Technology/Networking/HTTP.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=7 "System design interview, chapter 1, Scale from zero to millions of users, Works one request with real values: DNS returns 15.125.23.214, then an HTTP request..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=427 "System design big archive, Evolution of HTTP, Each version in one line: HTTP/0.9's single GET, HTTP/1.0's headers and status codes with a new connection per ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=79 "System design big archive, HTTP/1 -> HTTP/2 -> HTTP/3, The dates (1996, 1997, 2015, 2019) and what each version added: pipelining and headers, then stream pr..."), [▶1](https://www.youtube.com/watch?v=0OrmKCB0UrQ&t=720s "Hussein Nasser, Hyper Text Transfer Protocol Crash Course, Demo Request/Response, Build Web Server, 12:00 to 20:20, A request and its response shown on a web..."), [▶2](https://www.youtube.com/watch?v=SzwjnoPI--M&t=190s "Arpit Bhayani, What exactly is the HTTP protocol and how to write a new one from scratch?, Raw TCP HTTP request demo, 3:10 to 6:12, An HTTP request typed by ..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/textbook/04-the-shell-curl-and-status-codes.md "The shell, curl and status codes, system-design/foundations, chapter 04. Reads one 'curl -v' transcript line by line against a Python server, then gets 200, ...")</sub> clients with no bridge**, per
  [the access paths](../../../../../environment/overview.md#access-paths): one goes through the Vite
  [proxy](../../../../../../../Obsidian/Information%20Technology/System%20Design/Scaling/Reverse%20Proxy.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=397 "System design big archive, Forward proxy versus reverse proxy, The two side by side: a forward proxy acts for users (protecting them, blocking sites, caching..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=18 "Grokking the system design interview, section 15, Proxy server, Open, anonymous and transparent proxies, then the reverse proxy that fetches from servers and..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=312 "System design big archive, Load balancers vs API gateways vs reverse proxy, How a reverse proxy overlaps with a load balancer and an API gateway, and how the..."), [▶1](https://www.youtube.com/watch?v=B2G49HZxnRE&t=300s "Hussein Nasser, The Anatomy of a Proxy Server, Connection Establishment with an HTTP Proxy, 5:00 to 15:22, Traces one connection through an HTTP proxy, after..."), [▶2](https://www.youtube.com/watch?v=4NB0NDtOwIQ&t=132s "ByteByteGo, Proxy vs Reverse Proxy (Real-world Examples), Reverse Proxy, 2:12 to 4:15, The reverse proxy after the forward and transparent proxy chapters. Ch..."), [◆](../../../../../../../goal-setting/learning/system-design/devops-and-deployment/plans/13-dev-under-compose-with-nginx.md "Dev under Compose, with Nginx in front, system-design/devops-and-deployment, plan 13. Nginx serves '/static/' itself and forwards '/api/' to the app containe...")</sub>, one hardcodes `127.0.0.1:8000` and needs [CORS](../../../../../../../Obsidian/Information%20Technology/Networking/CORS.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=Ka8vG5miErk&t=240s "Hussein Nasser, Cross Origin Resource Sharing (Explained by Example), No 'Access-Control-Allow-Origin' header is present, 4:00 to 8:10, The first CORS error ..."), [▶2](https://www.youtube.com/watch?v=Ka8vG5miErk&t=610s "Hussein Nasser, Cross Origin Resource Sharing (Explained by Example), OPTIONS 405 Method not Allowed (Preflight failed), 10:10 to 17:00, A preflight request ..."), [◆](../../../../../../../goal-setting/learning/projects/attica/event-creation/plans/02-rebuild-from-scratch/plans/13-vite-proxy-and-cors.md "The Vite proxy and CORS, projects/attica/event-creation/plans/02-rebuild-from-scratch, plan 13. The wizard wired to the backend three ways in turn: broken cr...")</sub>. **`schedulingApi.js` is one of them and
  `BidModal.jsx` may be the other.** Check which before assuming a fix in one place reaches both.
- **The Vite dev server owns the proxy**, so it must be running for the browser half of this work.
- **`python manage.py test` has two known failures** in `events/tests.py`. A third is this plan's.

## Considerations

Navigation: ⬅️ [Environment facts this plan depends on](#environment-facts-this-plan-depends-on) | 📋 [TOC](#table-of-contents) | [Next](#the-claim) ➡️

**Expected runtime.** One day. The change is small; deciding what each key should be derived from is
the work.

**Prerequisites.** None hard. [01](01-settle-what-a-hold-is.md)'s answer helps for the checkout keys,
because what counts as "the same intent" depends on when a hold starts.

**Known issues.** None specific. This plan touches no database engine and no migration.

**The seven keys are not one problem.** A request to book and a request to release a checkout have
different notions of "the same intent", and a single derivation rule applied to all seven is how one
of them ends up deduplicating two actions a user genuinely meant to take twice.

## The claim

Navigation: ⬅️ [Considerations](#considerations) | 📋 [TOC](#table-of-contents) | [Next](#why-this-plan-exists) ➡️

**Clicking Request to Book twice creates one booking request.** The key stops describing when the
click happened and starts describing what the user was trying to do.

## Why this plan exists

Navigation: ⬅️ [The claim](#the-claim) | 📋 [TOC](#table-of-contents) | [Next](#what-happens-visual) ➡️

**The problem.** A key generated per call catches exactly one of the three ways a request arrives
twice, and it is the one the network handles anyway.

**Why it is not simply a bug.** The mechanism is real, the server half is right, and the frontend
half is defensible if you believe the threat is a dropped [TCP](../../../../../../../Obsidian/Information%20Technology/Networking/TCP.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=192 "System design big archive, How TCP Handshake Works?, Walks the three segments of one handshake: SYN carrying the client's initial sequence number, SYN-ACK ac..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=334 "System design big archive, TCP vs UDP, TCP as connection-oriented and reliable, with ordered, duplicate-free delivery and flow and congestion control, set ag..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=371 "System design big archive, Which Protocols Run on TCP and UDP, TCP at the transport layer under HTTP, HTTPS (TLS after the TCP connection) and SMTP, then HTT..."), [▶1](https://www.youtube.com/watch?v=qqRYkcta6IE&t=1140s "Hussein Nasser, TCP vs UDP Crash Course, Tcp demo (code), 19:00 to 24:25, A TCP server written and run on screen, after the chapter on TCP's pros and cons. C..."), [▶2](https://www.youtube.com/watch?v=bW_BILl7n0Y&t=280s "Hussein Nasser, What is the TCP 3-Way Handshake and Why Backend Engineers should understand it, Handshake Explained, 4:40 to 8:50, The handshake itself, foll..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/plans/09-https-and-three-round-trips.md "HTTPS, and three round trips, system-design/foundations, plan 09. Times the TCP connection with 'curl -w' as the second of the three round trips a new HTTPS ...")</sub> retransmission. It is the wrong threat
model rather than a broken implementation, and stating it that way is what makes the fix obvious:
**the key has to be a function of the user's intent, not of the moment of sending.**

**What "intent" means here, and why it is per endpoint.** For `createRequest` it is plausibly the
organizer, the resource, and the requested window: asking twice for the same artist on the same
Saturday is one intent however many times the button is pressed. For `checkout-release` it is
probably the session id alone. For `withdraw` it is the request id. **These are different rules and
task 2.1 writes all seven down before any code changes.**

**The eighth site is a warning about the seventh.** `BidModal.jsx` invented its own scheme, which
means the shared helper was not reachable or not obvious from there. A fix that only touches
`schedulingApi.js` leaves that lesson unlearned.

## What happens (visual)

Navigation: ⬅️ [Why this plan exists](#why-this-plan-exists) | 📋 [TOC](#table-of-contents) | [Next](#illustrations) ➡️

```
  THREE WAYS ONE INTENT ARRIVES TWICE            caught today?

  1. the network retransmits the same request     ✓ yes
     same headers, same key                          (and TCP would have anyway)

  2. the user clicks the button twice              ✗ no
     new call, new UUID, two rows                    ← the common one

  3. the app retries after a timeout               ✗ no
     new call, new UUID, two rows                    ← the silent one

  the key today answers "when was this sent"
  the key needed answers "what was the user trying to do"
```

## Illustrations

Navigation: ⬅️ [What happens (visual)](#what-happens-visual) | 📋 [TOC](#table-of-contents) | [Next](#description-what-to-build) ➡️

The scope's map draws gate ① [idempotency key](../../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> in red, standing open with its latch missing, in
`Prompt 2 (Subject): The defence line` and in the capstone.

**This is the plan that closes it.** When it lands, gate ① turns green and solid in both pieces, and
the capstone's "present, cannot fire" banner shrinks from three gates to two.

## Description: what to build

Navigation: ⬅️ [Illustrations](#illustrations) | 📋 [TOC](#table-of-contents) | [Next](#purpose-and-goal) ➡️

1. **A derivation rule per endpoint**, seven of them, each saying what "the same intent" means there.
2. **The changed helper**, taking the intent's components rather than a prefix.
3. **`BidModal.jsx` brought onto the same helper**, or a written reason why it stays separate.
4. **A test** proving two identical calls produce one row.

## Purpose and goal

Navigation: ⬅️ [Description: what to build](#description-what-to-build) | 📋 [TOC](#table-of-contents) | [Next](#tasks) ➡️

Serves [objective 2](../MASTER_PLAN.md#objectives). Delivers [Goal 2](../MASTER_PLAN.md#goals).

Checkable outcomes:

1. Seven derivation rules are written down, each with what it treats as one intent.
2. Two rapid clicks on Request to Book produce one `BookingRequest`.
3. `IdempotencyRecord` count stops tracking call count.
4. `BidModal.jsx` uses the shared helper or has a written exemption.

## Tasks

Navigation: ⬅️ [Purpose and goal](#purpose-and-goal) | 📋 [TOC](#table-of-contents) | [Next](#instructions) ➡️

For Claude to execute. Ask Claude to do these.

### 0. 🧭 Preflight: check this plan before working from it

- [ ] **Run the following prompt:** `/verify-plan @plans/create-event-end-to-end/plans/contention-and-holds/plans/06-make-a-repeat-harmless.md`

▶ **Next: [instruction 3](#3--watch-two-clicks-become-two-rows)**, because the failure should be
seen before it is fixed.

### 1. 🔍 Find every key and every consumer

◀ **Needs: [instruction 3](#3--watch-two-clicks-become-two-rows)** done, so the baseline is observed.

- [ ] **1.1 List every place a key is generated or sent**
  ```bash
  cd /home/molef/Work/attica/frontend/src
  grep -rn "Idempotency-Key\|idempotency_key\|generateIdempotencyKey" . | sort
  ```
  - Produces: the full list, expected to be the seven in `schedulingApi.js` plus `BidModal.jsx`.
  - Done when: the count is confirmed. **A ninth site is a finding**, not a rounding error.

- [ ] **1.2 Confirm which [HTTP](../../../../../../../Obsidian/Information%20Technology/Networking/HTTP.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=7 "System design interview, chapter 1, Scale from zero to millions of users, Works one request with real values: DNS returns 15.125.23.214, then an HTTP request..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=427 "System design big archive, Evolution of HTTP, Each version in one line: HTTP/0.9's single GET, HTTP/1.0's headers and status codes with a new connection per ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=79 "System design big archive, HTTP/1 -> HTTP/2 -> HTTP/3, The dates (1996, 1997, 2015, 2019) and what each version added: pipelining and headers, then stream pr..."), [▶1](https://www.youtube.com/watch?v=0OrmKCB0UrQ&t=720s "Hussein Nasser, Hyper Text Transfer Protocol Crash Course, Demo Request/Response, Build Web Server, 12:00 to 20:20, A request and its response shown on a web..."), [▶2](https://www.youtube.com/watch?v=SzwjnoPI--M&t=190s "Arpit Bhayani, What exactly is the HTTP protocol and how to write a new one from scratch?, Raw TCP HTTP request demo, 3:10 to 6:12, An HTTP request typed by ..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/textbook/04-the-shell-curl-and-status-codes.md "The shell, curl and status codes, system-design/foundations, chapter 04. Reads one 'curl -v' transcript line by line against a Python server, then gets 200, ...")</sub> client each one uses**
  - Per [the access paths](../../../../../environment/overview.md#access-paths) there are two, one
    through the Vite [proxy](../../../../../../../Obsidian/Information%20Technology/System%20Design/Scaling/Reverse%20Proxy.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=397 "System design big archive, Forward proxy versus reverse proxy, The two side by side: a forward proxy acts for users (protecting them, blocking sites, caching..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=18 "Grokking the system design interview, section 15, Proxy server, Open, anonymous and transparent proxies, then the reverse proxy that fetches from servers and..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=312 "System design big archive, Load balancers vs API gateways vs reverse proxy, How a reverse proxy overlaps with a load balancer and an API gateway, and how the..."), [▶1](https://www.youtube.com/watch?v=B2G49HZxnRE&t=300s "Hussein Nasser, The Anatomy of a Proxy Server, Connection Establishment with an HTTP Proxy, 5:00 to 15:22, Traces one connection through an HTTP proxy, after..."), [▶2](https://www.youtube.com/watch?v=4NB0NDtOwIQ&t=132s "ByteByteGo, Proxy vs Reverse Proxy (Real-world Examples), Reverse Proxy, 2:12 to 4:15, The reverse proxy after the forward and transparent proxy chapters. Ch..."), [◆](../../../../../../../goal-setting/learning/system-design/devops-and-deployment/plans/13-dev-under-compose-with-nginx.md "Dev under Compose, with Nginx in front, system-design/devops-and-deployment, plan 13. Nginx serves '/static/' itself and forwards '/api/' to the app containe...")</sub> and one hardcoding `127.0.0.1:8000`.
  - Produces: one line per site naming its client.
  - Done when: it is known whether a change to the shared helper reaches `BidModal.jsx` at all.

- [ ] **1.3 Read the server side, so the fix matches what it expects**
  - `IdempotencyRecord` is unique per owner, endpoint and key; `create_request` raises
    `IdempotencyConflictError` on a key reused with a different payload.
  - Produces: one paragraph on what the server does with a repeated key, quoted.
  - Done when: it is clear whether a stable key with a *changed* payload is a conflict or an
    overwrite, because that decides whether the window can be edited after a first attempt.

▶ **Next: [task 2.1](#2--derive-the-keys-from-intent)**.

### 2. 🔨 Derive the keys from intent

◀ **Needs: [task 1.3](#1--find-every-key-and-every-consumer)**.

- [ ] **2.1 Write the seven derivation rules before changing any code**
  - One row per endpoint: what counts as the same intent, which values the key is built from, and
    what a user would have to do to legitimately send the same key twice.
  - Produces: the table in `notes.md` beside this plan.
  - Done when: each row's last column is filled. **That column is the safety check**: if a
    legitimate repeat would be silently swallowed, the rule is too broad.

- [ ] **2.2 Change the helper to take the intent's components**
  - Produces: a helper that hashes or concatenates the named components rather than calling
    `crypto.randomUUID()`.
  - Done when: calling it twice with the same components returns the same string.

- [ ] **2.3 Update the seven call sites**
  - Produces: seven changed calls, each passing what its row in the table names.
  - Done when: `grep -c "randomUUID" frontend/src/api/schedulingApi.js` returns 0.

- [ ] **2.4 Bring `BidModal.jsx` onto the helper, or exempt it in writing**
  - It currently sends `bid-${Date.now()}`.
  - Produces: either the changed call, or a paragraph in [the ledger](../decisions-taken-here.md)
    saying why bids are different.
  - ❌ **Do not leave it as it is with no note.** `Date.now()` collides within a millisecond and
    fails to match across one, which is the worst of both behaviours.

- [ ] **2.5 Write the test**
  - Two identical `createRequest` calls, one `BookingRequest` row.
  - Produces: a test in `backend/main/scheduling/tests.py`, as a Django `TestCase`. **There is no
    working pytest here**, per
    [the known gaps](../../../../../environment/overview.md#known-gaps--non-obvious-constraints).
  - Done when: it passes, and the suite has no failures beyond the two known ones.

▶ **Next: [instruction 4](#4--click-it-twice-again)**.

### Z. 🧹 Close out

- [ ] **Run the following prompt, if any run in this plan went red:** `/ingest-error-pattern --from-run-log`
- [ ] **Run the following prompt:** `/sync-plan-tree @plans/create-event-end-to-end/plans/contention-and-holds/MASTER_PLAN.md`

## Instructions

Navigation: ⬅️ [Tasks](#tasks) | 📋 [TOC](#table-of-contents) | [Next](#the-engagement-gate) ➡️

For you to follow manually. Do these yourself.

### 3. 🖥️ Watch two clicks become two rows

◀ **Needs: [task 0](#0--preflight-check-this-plan-before-working-from-it)**.

Before the fix. This is the observation that makes the rest of the plan worth doing, and it takes
five minutes.

3.1 **Bring the stack up and reach the marketplace step**
   - Follow [Stack § 1](../../../../../runbook/running-the-web-app/bringing-the-stack-up.md#1-bring-the-whole-stack-up),
     then navigate a draft to `/listing/<id>/step3`.
   - Expected result: provider cards with Request to Book buttons.
   - ❌ No providers: seed per
     [Seeding § 1](../../../../../runbook/preparing-the-data/seeding-and-resetting-data.md#1-seed-the-marketplace-providers).

3.2 **Open the Network tab and click Request to Book twice, fast**
   - Expected result: two requests to `/requests/create/`.
   - ✅ **Compare their `Idempotency-Key` headers.** They will differ. Screenshot both headers side
     by side and save under `runbook/images/booking/`. That screenshot is this plan's evidence.
   - ❌ Only one request fires: the button disables itself after the first click, which is a
     mitigation and not a fix. Note it, then reproduce by other means: reload mid-request, or use
     two browser tabs. **A disabled button does not survive a slow network.**

3.3 **Count the rows**
   ```bash
   cd /home/molef/Work/attica/backend/main && python3 -c "
   import sqlite3; c=sqlite3.connect('db.sqlite3')
   print('requests:', c.execute('select count(*) from scheduling_bookingrequest').fetchone()[0])
   print('idempotency rows:', c.execute('select count(*) from scheduling_idempotencyrecord').fetchone()[0])
   "
   ```
   - Expected result: both counts went up by two.
   - ✅ Write both numbers down. **Two requests and two [idempotency](../../../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Idempotency.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=160 "System design interview, chapter 10, Design a notification system, Reliability, Works the duplicate-notification case: delivery cannot be exactly once, so ea..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=380 "System design big archive, How to Design Good APIs, Which HTTP methods are idempotent (GET, HEAD, PUT, DELETE) and which are not (POST, PATCH), then idempote..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=143 "System design big archive, A Cheatsheet on REST API Design Best Practices, Idempotent endpoints for safe retries, especially for POST, and idempotency keys t..."), [▶1](https://www.youtube.com/watch?v=m6DtqSb1BDM&t=673s "Arpit Bhayani, Build a robust Payments service using Idempotency Keys, Flow, 11:13 to 16:36, The flow of a payment request carrying an idempotency key, after..."), [▶2](https://www.youtube.com/watch?v=4OuaONkZw1I&t=68s "Hussein Nasser, Why Idempotency is very critical in Backend Applications, What is Idempotency, 1:08 to 7:12, What idempotency means for a backend request. Ch..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/textbook/02-the-api-contract-on-paper.md#23-the-idempotency-key-header "The API contract on paper, system-design/foundations, chapter 2, section 2.3. Works the three cases of 'POST /payments' with an 'Idempotency-Key': a new key ...")</sub> rows is the whole finding**: the
     mechanism ran and matched nothing.
   - ❌ Requests went up by one: something already deduplicates and the ledger's finding 2 needs
     correcting. Find what, and record it.

▶ **Next: [task 1.1](#1--find-every-key-and-every-consumer)**.

### 4. 🖥️ Click it twice again

◀ **Needs: [task 2.5](#2--derive-the-keys-from-intent)** done.

4.1 **Repeat instruction 3.2 and 3.3 exactly**
   - Expected result: two requests, **the same** `Idempotency-Key`, and the row count up by one.
   - ✅ Screenshot the matching headers next to the earlier pair. Before and after, same page, is
     the clearest evidence this plan can produce.
   - ❌ The second request returns an error rather than the first request's result: the server is
     treating the repeat as a conflict rather than a replay. Check what task 1.3 established about
     a repeated key with an identical payload; a replay should return the original result, not fail.

▶ **Next: [the engagement gate](#the-engagement-gate)**.

## The engagement gate

Navigation: ⬅️ [Instructions](#instructions) | 📋 [TOC](#table-of-contents) | [Next](#outputs--deliverables) ➡️

> This is the cheapest defence in the scope to fix and the one a real user is most likely to meet.
> Nobody needs a [race condition](../../../../../../../Obsidian/Information%20Technology/Concurrency/Race%20Condition.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=66 "System design interview, chapter 4, Design a rate limiter, Race condition, Works it with numbers: the counter in Redis is 3, two requests both read 3 before ..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=13 "Grokking the system design interview, section 11.3, Concurrency, Keeps two users from booking the same seat with a serializable transaction that reads the se..."), [▶1](https://www.youtube.com/watch?v=d8rmosXttTE&t=71s "Hello Interview, Concurrency in Low-level Design Interviews, Motivating Example, 1:11 to 3:23, The concrete case the rest of the video fixes, from a staff en..."), [▶2](https://www.youtube.com/watch?v=d8rmosXttTE&t=203s "Hello Interview, Concurrency in Low-level Design Interviews, Correctness: Check-Then-Act & Read-Modify-Write, 3:23 to 9:52, The two shapes most race conditio..."), [◆](../../../../../../../goal-setting/learning/projects/attica/architecture-decisions/plans/08-trace-the-race.md "Trace a two-actor race by hand, projects/attica/architecture-decisions, plan 08. Two accept requests drawn on paper as interleaved steps against one free dat...")</sub> to double-book by accident; they need a slow connection and a second
> click.

**Pass**

- Seven derivation rules written, each with what a legitimate repeat would look like
- Two rapid clicks produce one `BookingRequest`, observed in a browser and in the table
- Before and after screenshots of the two `Idempotency-Key` headers exist
- `BidModal.jsx` is on the shared helper or exempted in writing
- A test covers it, and the suite has no failures beyond the two known ones

**Fail**

- A single derivation rule was applied to all seven endpoints
- The fix was verified only by a test and never in a browser
- A button was disabled and called a fix

**Partial pass.** If `BidModal.jsx` turns out to use the other [HTTP](../../../../../../../Obsidian/Information%20Technology/Networking/HTTP.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=7 "System design interview, chapter 1, Scale from zero to millions of users, Works one request with real values: DNS returns 15.125.23.214, then an HTTP request..."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=427 "System design big archive, Evolution of HTTP, Each version in one line: HTTP/0.9's single GET, HTTP/1.0's headers and status codes with a new connection per ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=79 "System design big archive, HTTP/1 -> HTTP/2 -> HTTP/3, The dates (1996, 1997, 2015, 2019) and what each version added: pipelining and headers, then stream pr..."), [▶1](https://www.youtube.com/watch?v=0OrmKCB0UrQ&t=720s "Hussein Nasser, Hyper Text Transfer Protocol Crash Course, Demo Request/Response, Build Web Server, 12:00 to 20:20, A request and its response shown on a web..."), [▶2](https://www.youtube.com/watch?v=SzwjnoPI--M&t=190s "Arpit Bhayani, What exactly is the HTTP protocol and how to write a new one from scratch?, Raw TCP HTTP request demo, 3:10 to 6:12, An HTTP request typed by ..."), [◆](../../../../../../../goal-setting/learning/system-design/foundations/textbook/04-the-shell-curl-and-status-codes.md "The shell, curl and status codes, system-design/foundations, chapter 04. Reads one 'curl -v' transcript line by line against a Python server, then gets 200, ...")</sub> client and cannot share the
helper cleanly, an exemption with the reason is a pass.

## Outputs / Deliverables

Navigation: ⬅️ [The engagement gate](#the-engagement-gate) | 📋 [TOC](#table-of-contents) | [Next](#orchestration) ➡️

| What | Where |
|---|---|
| the seven derivation rules | `plans/.../contention-and-holds/plans/notes.md` |
| the changed helper and call sites | `frontend/src/api/schedulingApi.js` |
| the bid exemption or fix | `frontend/src/components/chat/BidModal.jsx` |
| the duplicate-click test | `backend/main/scheduling/tests.py` |
| before and after header screenshots | `runbook/images/booking/` |

## Orchestration

Navigation: ⬅️ [Outputs / Deliverables](#outputs--deliverables) | 📋 [TOC](#table-of-contents) | [Next](#references) ➡️

| Command | Triggered by | Outcome |
|---|---|---|
| `/verify-plan` | [task 0](#0--preflight-check-this-plan-before-working-from-it) | this plan is checked before it is worked from |
| `/ingest-error-pattern --from-run-log` | [task Z](#z--close-out) | the Error [Matrix](../../../../../../../Obsidian/Mathematics/Linear%20Algebra/Matrix.md#where-to-learn-this)<sub>[1](../../../../../../../Obsidian/Mathematics/references/textbooks/linear-algebra/linear-algebra-textbook.pdf#page=39 "Linear algebra textbook, section 1.3, Matrix notation, then the row-by-column product worked on a 2 by 3 times a 3 by 4 matrix (Example 5, page 43)."), [2](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/mathematics-for-machine-learning.pdf#page=28 "Mathematics for machine learning, section 2.2, Matrix addition and multiplication, inverse and transpose, and a system of linear equations written compactly ..."), [3](../../../../../../../Obsidian/Mathematics/references/textbooks/machine-learning/deep-learning-textbook.pdf#page=50 "Deep learning textbook, section 2.2, The matrix product, the element-wise product and its properties, as deep learning uses them."), [▶1](https://www.youtube.com/watch?v=QtAZsWseIKk&t=511s "tilestats, Matrices and matrix operations for beginners 1/2, Matrix multiplication, 8:31 to 12:27, Matrix multiplication for beginners, followed in the next ..."), [▶2](https://www.youtube.com/watch?v=kYB8IZa5AuE&t=212s "3Blue1Brown, Linear transformations and matrices (Essence of linear algebra, chapter 3), Basis vectors and matrices, 3:32 to 6:18, A matrix read as where the..."), [◆](../../../../../../../goal-setting/learning/deep-learning/transformers/textbook/03-multiply-two-matrices-row-by-column.md "Multiply two matrices row by column and say why the order matters, deep-learning/transformers, chapter 03. The same two matrices multiplied in both orders, t...")</sub> stops being empty |
| `/sync-plan-tree` | [task Z](#z--close-out) | the scope's status comes current |

## References

Navigation: ⬅️ [Orchestration](#orchestration) | 📋 [TOC](#table-of-contents) | [Next](#next-step) ➡️

| What | Where |
|---|---|
| the generator | `frontend/src/api/schedulingApi.js:27` |
| the seven call sites | the same file at `:80`, `:106`, `:118`, `:130`, `:142`, `:154`, `:313` |
| the eighth, with its own scheme | `frontend/src/components/chat/BidModal.jsx:26` |
| where the server reads the header | `backend/main/scheduling/views.py:435`, `:480`, `:548` |
| the record and its uniqueness | `backend/main/scheduling/models.py:546`, `:560` |
| the conflict it raises | `backend/main/scheduling/services.py:119` to `:133` |

## Next step

Navigation: ⬅️ [References](#references) | 📋 [TOC](#table-of-contents) | [Next](#recommended-skill) ➡️

[07 Break it on purpose](07-break-it-on-purpose.md) injects the four failures against every defence
this scope has now made real.

## Recommended skill

▶ `/write-tests backend/main/scheduling/tests.py` ✅ — for task 2.5, and it knows this repo uses
Django's runner rather than pytest.
   alt: `/demonstrate` to capture the before and after headers as a single piece of evidence.

## Error Matrix

Navigation: ⬅️ [Recommended skill](#recommended-skill) | 📋 [TOC](#table-of-contents)

### From global catalog

Empty. Populated by `/ingest-error-pattern` when a run here hits something already catalogued in
`~/.claude/GLOBAL_ERROR_CATALOG.md`.

### From project catalog

Empty. Populated by `/ingest-error-pattern --from-run-log` after a red run in this plan.
