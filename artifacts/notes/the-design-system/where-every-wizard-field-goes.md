# Where every wizard field goes

This map has one row for each thing the organizer can set or read in the current eight-step wizard,
and its home in [the create event workspace](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB). The
wizard's fields were read from `frontend/src/ListingStep1.jsx` to `ListingStep8.jsx` and
`ListingReview.jsx` at commit `17fb238`. The design's labels were read from its source.

## The map

| Wizard step | Wizard field | New home | Label in the design |
|---|---|---|---|
| Step 1 | `eventName` | Quick popover and When and guests | Event name |
| Step 1 | `description` | About the event | Description |
| Step 1 | `selectedEventType` | About the event | Event type |
| Step 1 | `region` | Where | Province |
| Step 1 | `genres` | About the event | Genres |
| Step 1 | `tags` | About the event | Tags or keywords |
| Step 1 | `theme` | About the event | Theme or style |
| Step 1 | `capacity` | Quick popover and When and guests | Expected guests |
| Step 1 | `videoUrl` | About the event | Promo video URL |
| Step 1 | `startDate` | The clicked slot and When and guests | Start date |
| Step 1 | `startTime` | Quick popover and When and guests | Start time |
| Step 1 | `endDate` | The clicked slot and When and guests | End date |
| Step 1 | `endTime` | Quick popover and When and guests | End time |
| Step 1 | `additionalNotes` | About the event | Additional notes |
| Scheduling | `resource_type` venue | Where | Venue |
| Scheduling | `resource_type` artist | Artists and Services | Artists |
| Scheduling | `resource_type` vendor | Artists and Services | Services |
| Scheduling | Request to Book | Where, and Artists and Services | Request |
| Scheduling | `attendee_count` | Sent from the guest count | Expected guests |
| Scheduling | `bookingRequestIds` | Each provider's row | Waiting for reply |
| Scheduling | Booking Summary drawer | Calendar letters and section summaries | accepted |
| Scheduling | Hold after acceptance | Each accepted provider's row and the Hold all banner | Hold slot |
| Location | `location.address` | Where | Address |
| Location | `location.lat` and `location.lon` | Where, from the address | The map and its pin |
| Ticket pricing | `base_price` | Tickets | Ticket price |
| Ticket pricing | `currency` | Tickets, in the price label | ZAR |
| Ticket pricing | `max_tickets_per_buyer` | Tickets | Most tickets per buyer |
| Ticket pricing | `refund_policy` | Tickets | Refund policy |
| Ticket pricing | `custom_policy` | Tickets | Your refund policy |
| Ticket pricing | `is_seated` | Tickets | Assigned seating |
| Ticket pricing | Seating chart upload | Tickets | Seating chart |
| Ticket pricing | `is_age_restricted` | Tickets | Age restricted (18+) |
| Ticket pricing | `access_type` | Tickets | Invite-only access |
| Ticket pricing | Potential revenue | Tickets | If every guest buys a ticket |
| Amenities | Food Trucks | About the event, under extras | Food Trucks |
| Amenities | Bar Available | About the event, under extras | Bar Available |
| Amenities | Merch Stall | About the event, under extras | Merch Stall |
| Amenities | Wheelchair Accessible | About the event, under extras | Wheelchair Accessible |
| Amenities | Outdoor Seating | About the event, under extras | Outdoor Seating |
| Amenities | Accepts Cards | About the event, under extras | Accepts Cards |
| Amenities | Special Guest Appearance | About the event, under extras | Special Guest Appearance |
| Amenities | VIP Area | About the event, under extras | VIP Area |
| Amenities | Meet & Greet | About the event, under extras | Meet & Greet |
| Amenities | Live Q&A | About the event, under extras | Live Q&A |
| Amenities | Photo Booth | About the event, under extras | Photo Booth |
| Media | Photos and video upload | About the event, under extras | Photos and video |
| Review | Publish listing | Panel header and the review inside the panel | Review and publish |
| Review | Ready to publish summary | The review inside the panel | Ready to publish? |

The wizard's step 6 is a splash screen with no field, so it has no row.

## Where the design changes what the wizard says

**Guests.** The wizard's capacity field does not reach a booking request, which always sends 1
attendee. The design has one guest count, and every request sends it.

**Accepted.** The wizard labels every accepted request Confirmed. The design says "Accepted, hold
needed" until a hold exists, and the review warns that an accepted provider without a hold will not be
booked. One Hold all button covers every accepted provider that has no active hold, with one checkout
session per provider so that letting go of one row leaves the others held.

**Every way a request can end.** The design shows withdrawing, rejecting a new time, no reply within
48 hours, an instant listing, letting go of a hold and a hold running out. Withdraw has a screen today
for pending requests only, and nothing runs the 48-hour expiry on a schedule, so those two need work
when the screens are built.

**Publishing.** An event needs a name, expected guests, an end after its start, a description, a
province and an address before it can go live. The quick popover stays at 4 fields (name, start, end
and guests), and the review names anything missing and opens the section that holds it.

**Address and province.** Attica's address search only returns its own listed venues, and 26 of the 31
venues in the database copy have a region. Requesting a venue fills an empty address and province from
that venue. A typed address that matches no venue asks for the province. Four region names are cities
(Cape Town, Durban, Johannesburg and Pretoria), so the build has to map them to their provinces.

**Ticket price.** The wizard starts every event at R 150. An organizer who never opens Tickets would
publish at that price, so the review always shows the ticket line with a Change button.

**Upload limit.** The wizard says 100 MB per file while the backend default is 50 MB. The design says
50 MB.

**Deposit.** The Booking Summary drawer shows a deposit line. The design shows no deposit, because the
first ticket is reserved and has no payment step.

**Genres and tags.** The design draws them as plain text fields. The wizard's add-and-remove chips can
carry over when the screen is built.

## The check

A script read 33 fields from the wizard's source, found each in this table's 48 rows, and found every
label in the design's source, so 0 fields are unplaced. It then ran the design's logic outside the
browser through [52 checks](workspace-logic-checks.txt), from clicking a slot to publishing, including
every path in [a provider's status from request to booked](provider-status-from-request-to-booked.png).

The workspace was also clicked through on the real Claude Design canvas in Chrome at version
`1795398261-03e8`. At desktop width that covered the slot, popover, every section heading on the way
to Artists, a venue and an artist accepted, Hold all, the review, publish, the guest page and a
reserved ticket, plus a second event with a typed address. At 390 pixels wide it covered the slot,
popover, panel, a venue request, the review and publish. Withdraw, reject, no reply, an instant
listing, let go and the Services rows were covered by the logic checks only.

<a href="create-event-workspace.jpg"><img src="create-event-workspace.jpg" width="420" alt="The week calendar with one event on Saturday beside a panel of five sections, two accepted providers and a Hold all 2 button"></a>
