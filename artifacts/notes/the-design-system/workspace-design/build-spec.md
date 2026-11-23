# Building the create event workspace

Row O-3 builds this screen on branch `loop/organizer`, so an organizer creates and publishes an event
from the calendar without the eight-step wizard. The owner approved the design at version
`1795398261-03e8` of [the private design canvas](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB), on
its Create event workspace page. Line numbers are from commit `970f84d`.

The design's source sits beside this file: [the screen and its logic](Workspace.dc.html) and
[its measurements in CSS](workspace.css). Read them as a reference, and build in React with the token
classes and the shared components in `frontend/src/components/ui/`. Every field's home is in
[the field map](../where-every-wizard-field-goes.md).

## Which row builds what

| Row | Part of the workspace |
|---|---|
| O-3 | The calendar, popover, panel, When and guests, About the event, the Where fields, Tickets, the review and publish |
| P-1 | The venue rows in Where, their statuses, and Hold all |
| P-2 | The artist rows |
| P-3 | The service provider rows |
| P-4 | Reserve a ticket on the guest page |

The panel is the "full editor" named in O-3's outcomes. The popover's Continue button opens it.

Give the workspace its own route and point the create button at it once it can publish. Leave
`/createEvent` and `/listing/*` in place, because `measure-create-event.spec.ts` still drives them.

## Where the data goes

**Drafts.** Create with `POST /api/events/event-drafts/`. Save into the draft's `data` under the same
step keys the wizard writes, because `_build_event_payload` in `backend/main/events/views.py` reads
those keys when it publishes. PATCH merges only the top level of `data` (`events/views.py:363`), so
every save sends the whole `steps` object or it erases the other sections.

**Publish rule.** The owner requires an event name, expected guests, an end after the start, a
description, a province and an address. `_reject_unpublishable` at `events/views.py:488` only refuses a
past start and a negative price, so O-3 adds these six checks on the server as well as in the review.

**Description.** The event has no description column. Publish reads `step1.notes` first, and the wizard
joins the description and additional notes into it. Save `step1.description` on its own as well as the
joined `step1.notes`, so the server's check cannot pass on additional notes alone.

**Province.** `Event` has no province column, `_build_event_payload` reads no region, and the wizard's
saved step 1 leaves it out. Save it as `step1.region` so the publish check can read it. Without a new
column, a published event keeps the province only if it is part of the address text, so add it there
when the address does not already name it. A new column needs a migration and the owner's yes.

**Guests.** Every booking request sends the real guest count as `attendee_count`.

**Address and province.** `GET /api/locations/search/` returns listed venues only. Requesting a venue
fills an empty address and province from it. A typed address asks for the province. Region names
include the cities Cape Town, Durban, Johannesburg and Pretoria, so map those to Western Cape,
KwaZulu-Natal, Gauteng and Gauteng. 5 of the 31 venues in the database copy have no region, and those
ask for the province too.

**Ticket price.** A new event starts at R 150, as the wizard does. The review always shows the ticket
line with a Change button, so the price cannot go live unseen.

**Holds.** Hold all makes one `POST /api/scheduling/checkout-sessions/start/` call per accepted request
with no active hold. A list containing an already held request is refused whole
(`scheduling/services.py:1369`). Release works per checkout session (`services.py:1702`), so one
session per request is what lets Let go free only its own row, through
`checkout-sessions/<id>/release/`.

**Provider lists.** Real providers come from `GET /api/scheduling/resources/`.

**After publish.** Most requests lose their draft link (`services.py:1953`), so read them with
`GET /api/scheduling/requests/?event=<id>`.

**Guest page.** `/events/:id` and the ticket API both require an account (`App.jsx:101`,
`tickets/views.py:8`), so a buyer signs in before reserving.

## What the prototype has that the build leaves out

The dashed "Preview" menu on each provider row only simulates a reply, so it is not built. Real
statuses come from the scheduling API. The sample providers are replaced by real listings.

## Gaps the design shows and the app does not close yet

1. **Accept new time books the old time on a draft.** `accept_counter` never copies `counter_start_at`
   and `counter_end_at` in its draft branch (`services.py:1153`), and publish books
   `requested_start_at` (`services.py:1889`). Row P-1 fixes this, by the owner's answer to board
   question 43, and proves that a draft's accepted new time is the time booked at publish.
2. **Deposits have no step in the design.** A held request whose provider requires a deposit is not
   booked at publish without a mock payment (`services.py:300`). 0 of the 16 provider policies in the
   database copy require one. If a provider does, the row and the review must say it will not be booked.
3. Withdraw has a screen for pending requests only (`BookingRequestPage.jsx:1121`). The workspace adds
   it to its rows, including for a new time.
4. Nothing runs the 48-hour request expiry on a schedule, so "Expired, no reply" will not appear by itself.
5. Hold again after a hold ends was read in `scheduling/services.py` and has not run end to end.

## How to prove it

1. A browser test clicks a slot, fills the popover, completes the panel and publishes, at 1280 and 390
   pixels wide.
2. Publishing with each of the six required values missing is refused by the server.
3. The layout between 861 and 1160 pixels wide is opened and clicked, because the design was not
   checked there.
4. The whole flow is completed by keyboard alone, because the design was not checked that way.
5. A click sent straight after another action reaches its own button and never the calendar behind the
   panel. Automated clicks missed twice on the prototype and the cause is not proven.
6. Nothing shows as confirmed before the server commits it.
7. Clicks and seconds to publish are measured with the friction script and compared with the old
   wizard's required-only path: 9 screens, 19 clicks and 6 answers.

Every run uses the loop's database copy and passes `--output` outside the repository.
