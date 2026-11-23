# O-3 plan: an organizer creates an event from the calendar

Back to [row O-3](o-3-create-event.md).

This row is done when an organizer clicks a calendar slot, fills the four-field popover, completes the panel and publishes at 1280 and 390 px, and the server refuses a publish missing any of the six required values. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

The screen follows the [workspace build spec](../../artifacts/notes/the-design-system/workspace-design/build-spec.md), which the owner approved at design version `1795398261-03e8` (board question 40). The keyboard path and deposit state come from version `1795408567-abda`, in [the workspace with keyboard and deposit](../../artifacts/notes/the-design-system/workspace-design/Workspace-with-keyboard-and-deposit.dc.html), which changes no layout. Each wizard field's new home is in the [field map](../../artifacts/notes/the-design-system/where-every-wizard-field-goes.md).

## What is broken today

| What an organizer meets at commit `8f4f7c3` | Where |
|---|---|
| Creating an event takes 9 screens, 19 clicks and 6 answers on the required-only path | `artifacts/results/how-much-friction-event-creation-has/` |
| The server publishes an event with no guests, end, description, province or address | `_reject_unpublishable`, `backend/main/events/views.py:488` |
| The wizard saves neither the province nor the description on its own | `frontend/src/ListingStep1.jsx:205` |
| The navbar covers 15 of the wizard's controls on phone | backlog bug F-36 |

## The pieces

1. **Refuse an incomplete first publish on the server.** A failing test comes first, with one case for each of the six values. `_reject_unpublishable` then names every missing value in one 400 response. The wizard saves `step1.region` and `step1.description`, and test drafts that publish gain the six values.
2. **Build the calendar and popover.** A new route at `/events/new` shows a week calendar. Clicking a slot opens the four-field popover (name, start, end, guests), and Continue creates the draft through `POST /api/events/event-drafts/`. The week is one tab stop, arrow keys move between slots, and Enter opens and saves the popover. Two buttons move between weeks, past hours cannot be picked, and events at the same time sit side by side.
3. **Build the panel's When and guests and About the event.** Every save sends the whole `steps` object, because PATCH merges only the top level of `data`. `step1.description` is saved apart from the joined `step1.notes`.
4. **Build Where and Tickets.** Address search, province with the four city names mapped to their provinces, and the province added to the address text when it is absent. Tickets start at R 150. The venue, artist and service provider rows belong to P-1, P-2 and P-3.
5. **Build the review and publish, then point Create event at it.** The review names what is missing, opens the section that holds it, and always shows the ticket line with a Change button. Nothing shows as confirmed before the server commits it. Escape closes the review, then the panel, and focus returns to the event's block. `/createEvent` and `/listing/*` stay in place.
6. **Prove it.** Run the seven checks in the [build spec's proof list](../../artifacts/notes/the-design-system/workspace-design/build-spec.md#how-to-prove-it), take the screenshots, measure clicks and seconds to publish against the old wizard's required-only path, and close the row under the shared rules.

## Rules this row settles

**The six checks apply to a first publish.** Republishing an event that is already live skips them, so an event published before this rule can still be edited.

**The old wizard follows the same rule.** Its full path still publishes. Its required-only path leaves out expected guests, so the server now refuses it. The recorded baseline of 9 screens, 19 clicks and 6 answers stays the comparison, and the friction loop adapts `measure-create-event.spec.ts` to the new flow.

## Traps the spec names

- PATCH replaces any top-level key it receives, so a partial `steps` object erases the other sections.
- The server's timezone is UTC while `end_time` is the browser's local time, so the workspace saves `start_date` and `end_date` as full UTC moments. An event ending after midnight is refused otherwise.
- Address search returns listed venues only, and 5 of the 31 venues have no region.
- A provider requiring a deposit is not booked at publish. 0 of the 16 provider policies require one today. P-1 shows `Held, deposit needed` on that provider's row and says in the review that it will not be booked, with no payment code.
- Automated clicks missed their target twice on the prototype, so the proof checks that a click reaches its own button and never the calendar behind the panel.
- The design was not checked between 861 and 1160 px. Its keyboard path passed the 68 logic checks in [the keyboard and deposit results](../../artifacts/notes/the-design-system/workspace-design/keyboard-and-deposit-checks.txt) and a headless preview and was never clicked on the real canvas, so the proof runs it in the real app.

## Still open

Republishing an event with a required value cleared is not refused. This is recorded in the backlog when piece 1 lands.
