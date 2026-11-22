# What each loop branch changes

Back to [how the whole event moves](README.md). The state pictures are drawn from commit `e86185c`.
This page runs the same 50 state changes on each loop branch, with the same database and steps.

<a href="what-each-branch-changes.png"><img src="what-each-branch-changes.png" width="200" alt="Grid of the state changes broken on main, with each branch's result"></a>

| Version | Commit | Works | Broken | Missing | Changes against main |
|---|---|---|---|---|---|
| `main` | `e86185c` | 21 | 14 | 15 | 0 |
| `loop/bugs` | `ae9e672` | 30 | 5 | 15 | 9 |
| `loop/design` | `c725302` | 21 | 14 | 15 | 0 |

## `loop/bugs` at `ae9e672`

| Record | Change | On main | Here | Code | What the run showed |
|---|---|---|---|---|---|
| Hold | active past its time → still active, slot still taken | broken | working | `scheduling/services.py:1929` | Hold ran out, publish ran: session expired, booking made: False, slot 0 of 1 until the expiry command is run by hand, then 0 of 1. |
| Request | approved, no hold → published with no booking | broken | working | `scheduling/services.py:1951` | Publish HTTP 200 skipped it, a later hold returned HTTP 201, and publishing again made 1 booking. |
| Ticket | none → reserved, buyer id left out | broken | working | `tickets/serializers.py:12` | HTTP 201 when the body leaves out the buyer id the server then overwrites. |
| Ticket | reserved → paid, no payment | broken | working | `tickets/serializers.py:12` | HTTP 200: the buyer's change was ignored and the ticket stays reserved. |
| Ticket | none → paid, no payment | broken | working | `tickets/serializers.py:12` | HTTP 201, ticket created as reserved. |
| Ticket | none → reserved on a draft event | broken | working | `tickets/views.py:15` | HTTP 400 for an event that is still a draft. |
| Ticket | none → reserved over the buyer limit | broken | working | `tickets/views.py:15` | HTTP 400 for 11 tickets with a limit of 10. |
| Ticket | reserved → moved to another account | broken | working | `tickets/serializers.py:12` | HTTP 200: the ticket's buyer changed to another account: False. |
| Ticket | none → list, not logged in | broken | working | `tickets/views.py:7` | HTTP 401 for a visitor who is not logged in. |

**Still broken here**

| Record | Change | Code | Board row |
|---|---|---|---|
| Event | published → published with is_draft true | `events/serializer.py:69` | F-23 |
| Event | published → deleted | `tickets/models.py:6` | F-11 |
| Request | pending → approved, 200 guests | `scheduling/services.py:361` | P-1 |
| Request | approved, hold refused → published with no booking | `scheduling/services.py:1951` | P-1 |
| Booking | confirmed → completed, before it happens | `scheduling/services.py:2305` | F-12 |

## `loop/design` at `c725302`

No state change differs from main.

## How it was made

`check-branches.py` exports each loop branch's committed code to `/tmp/attica-loop-arch/branches/`, runs
`prove-every-transition.py` on a fresh copy of the database at `e86185c`, and keeps each result in
`branch-checks/`. A commit already checked is not run again. It reads committed code only, so a loop's
uncommitted work is not in these results, and it calls the API without driving the screens.
