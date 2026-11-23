# How the create workspace fits Attica

## The create event workspace: high-level design

<a href="create-workspace-high-level-design-explainer.svg"><img src="create-workspace-high-level-design-explainer.svg" width="720" alt="The workspace screens in the browser call Django through the Vite proxy. Django's address, ticket, draft and scheduling APIs write to one SQLite file, with a new publish check beside the Draft API."></a>

**What it shows**

The approved create event workspace and the parts of Attica it touches, from the browser through the Vite proxy and Django to SQLite. Solid boxes exist at commit `970f84d`. Dashed boxes are what rows O-3 and P-1 to P-4 add. The picture holds 12 boxes and 14 arrows.

**How we got it**

The boxes and the row split come from [the build spec](../../notes/the-design-system/workspace-design/build-spec.md) and [the design source](../../notes/the-design-system/workspace-design/Workspace.dc.html). Every route, table and rule was then read from the application code at commit `970f84d` in the organizer worktree. Nothing was run. The drawing comes from `create-workspace-high-level-design-explainer.json` through the `hld-diagram` skill's `build_panels.py`, and the page is published at [the private Create Workspace Design page](https://claude.ai/artifact/AwkpFG5jLbRWsMcGwsPmeP).

**What it lets you say**

The workspace needs one new server part, the publish check for the owner's six required values. Drafts, address search, tickets, requests and holds already have endpoints.

**What it cannot say**

It does not show that any path works when run, because the drawing rests on a static read. It leaves out Channels and Redis because the scheduling calls never use the channel layer, and Redis touches scheduling only through the outbox worker's webhook counters. It draws no payment path because the first ticket is reserved.

**Where the code and the build spec differ**

The page's closed notes list all 11 with file and line. Four change what the build must do:

1. Accepting a new time on a draft keeps the old time, because `accept_counter` never copies the counter times to the requested times (`scheduling/services.py:1153`, booked at `:1889`).
2. Hold all must leave out requests that are already held, or the server refuses the whole list (`scheduling/services.py:1369`).
3. Let go on one row releases every provider in the same hold (`scheduling/services.py:1702`).
4. The event has no place for a province, so a typed address loses it at publish (`events/models.py:19`, `events/views.py:408`).

**Where it came from and what judged it**

A read-only Codex review checked the spec and panels against code excerpts. Its findings on label size, the republish exception, the booking conditions and the browser group's name were applied. Its request to mark routes and the expiry schedule as unverified was not applied, because it saw only excerpts and those facts were read from the full files. Its point that "never started" claimed too much was applied as "nothing schedules it".

**Pictures on the page**

`img/create-event-workspace.jpg` sits on the calendar and panel boxes, and `img/provider-status-from-request-to-booked.png` on the panel box. Both show the planned design. The first shows the sample venue name "Rise Rooftop, Sandton, Johannesburg", which has not been checked against real businesses, so replace it before the page is shared beyond its owner.

**Panels**

Status lines and shapes come from the build spec and the code. Every box reads "not checked" because no facts file records these parts for this design. No panel has walked UI steps. The Record blocks show selected fields only.

Components still lacking a screenshot: calendar, panel, guest, vite, search, tickets, drafts, scheduling, check, expiry, event-tables, booking-tables.

codex stills: not answered

**Held since 2026-11-23.** This picture serves the row O-3 build. One line linking it is owed in `environment/00-INDEX.md` under "Pictures", and its section is owed in the scene library. This run was limited to this folder.

### Versions

- [Version 1, 2026-11-23](create-workspace-high-level-design-explainer__2026-11-23.svg): first drawing, 12 boxes and 14 arrows.
