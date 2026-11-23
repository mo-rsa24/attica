# Building the create event workspace

Row O-3 builds this screen on branch `loop/organizer`, so an organizer creates and publishes an event
from the calendar without the eight-step wizard. The owner approved the design at version
`1795398261-03e8` of [the private design canvas](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB), on
its Create event workspace page. Line numbers are from commit `970f84d`.

The design's source sits beside this file: [the screen and its logic](Workspace.dc.html) and
[its measurements in CSS](workspace.css). Read them as a reference, and build in React with the token
classes and the shared components in `frontend/src/components/ui/`. Every field's home is in
[the field map](../where-every-wizard-field-goes.md).

Version `1795413973-2187` adds a keyboard path, a deposit state, agreed prices and reserved counts with
no layout change. Its source is [the latest workspace](Workspace-with-keyboard-and-deposit.dc.html), and
[68 logic checks](keyboard-and-deposit-checks.txt) pass on it.

**Keyboard.** The week is one tab stop, and arrow keys move between slots. Enter opens the popover and
saves it. Escape closes the review first, then the panel, and focus returns to the event's block.

## What each P row needs from the design

**P-1, venue.** A new-time row states the proposed time and price before the organizer accepts:
"Proposes 19:00 to 23:00 for R 6,500". Accepting copies `counter_start_at` and `counter_end_at` onto the
request, and the row and review then show the agreed time.

**Every provider row, on a phone.** Below 521 pixels wide, a row with two or more buttons puts them on
their own line under the provider's name, so the name keeps the full width. A row with one button keeps it
to the right of the name, so a list of providers stays short. `ProviderRow.jsx` is shared by P-1, P-2 and
P-3.

**Every provider row, when a provider proposes terms.** The status and the button name what changed. A new
time reads "New time proposed" and "Accept new time". A new price at the same time reads "New price
proposed" and "Accept new price". Both together read "New time and price" and "Accept both".

**The review, when a provider's time differs from the event.** Accepting a new time changes that booking
and leaves the event's own time as it was. So a review line whose agreed time falls outside the event
reads "Agreed 19:00 to 22:00, outside your event's 18:00 to 19:00", with a Change event time button that
opens When and guests. It warns and does not block publishing. Every "Becomes a booking" line names the
price, using the listed price when the provider changed only the time.

**Every provider row, after publish.** A row never tells the organizer to do something "before
publishing" on a live event. A provider that requires a deposit is left out of the "Hold their slots so
they become bookings" count, because holding it cannot produce a booking until a payment step exists.

**P-2, artist.** The row shows "Listed at" until a price is agreed, then "Agreed". `Booking` has no price
column, so read the agreed price through `source_request.counter_rate` and fall back to the request's
`resource_price_display`. A read-only serializer field does this with no migration.

**P-2, the artist's face.** The owner chose a photo on every artist row. A 40 pixel round photo sits to the
left of the name, cropped with `object-fit: cover`, with `alt=""` because the name is beside it and
`loading="lazy"`. An artist with no photo, or a photo that fails to load, shows their initials in white on
a dark circle, and never a stock picture. Add a read-only `photo_url` to `MarketplaceResourceSerializer`
with no migration. It returns the account's picture if `_is_placeholder_profile_image` says it is real,
then `artist.profile_image`, then `null`, so `default_profile.jpg` never counts as a photo. Build the URL
with `_to_media_url` from `artists/serializers.py`. P-3 uses the same row prop for service providers.

**P-3, service provider.** The row is the same as the artist's. The calendar block's V, A and S letters
and the panel show each party's status.

**P-4, ticket buyer.** Build the Reserve card from [the event page design](../other-screens-design/Event-Page.dc.html)
and the list from [the My tickets design](../other-screens-design/My-Tickets.dc.html). Replace the event
page's list of other buyers' tickets with that card, and stop returning those tickets and buyer ids
from the event API. `TicketSerializer` returns only the event id, so add the event's name, date and venue
as read-only fields. The organizer's Tickets section reads "12 reserved", which needs a read-only sum of
`Ticket.quantity` on the event. Add no payment code.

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

**Address and province.** `GET /api/locations/search/` returns every saved location, including 2 of the
31 in the database copy that are not approved, so the workspace's "Listed venues" group needs an
`is_approved` filter on that endpoint. Requesting a venue
fills an empty address and province from it. A typed address stays when a venue is requested, so the
venue's row offers Use this address, which sets both the address and the province. A typed address with
no venue chosen asks for the province. Region names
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

1. **Deposits have no step in the design.** A held request whose provider requires a deposit is not
   booked at publish without a mock payment (`services.py:300`). 0 of the 16 provider policies in the
   database copy require one. If a provider does, the row and the review must say it will not be booked.
2. Withdraw has a screen for pending requests only (`BookingRequestPage.jsx:1121`). The workspace adds
   it to its rows, including for a new time.
3. Nothing runs the 48-hour request expiry on a schedule, so "Expired, no reply" will not appear by itself.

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
