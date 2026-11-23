# Building the screens around the first event

This spec is for the styling pass in Phase 12 of the [roadmap](../../../../ROADMAP.md), which starts once
board row E-1 proves one organizer can run a whole event. It replaces five screens whose current
versions show wrong or fake information. The designs are on the Other screens page of
[the private design canvas](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB), at version
`1795420385-95f8`. Row P-4 builds the event page's Reserve card and My tickets, because a buyer cannot
reserve without them. Everything else here waits for E-1.

The design sources sit beside this file. Read them as a reference, and build in React with the token
classes and shared components in `frontend/src/components/ui/`. [The screen inventory](../what-the-other-screens-hold.md)
holds every current field, endpoint and failure with its `file:line`.

## What replaces what

| Design | Replaces | Route | Data it reads |
|---|---|---|---|
| [My work](My-Work.dc.html) | My Events for organizers, and the organizer dashboard | `/my-events`, with `/dashboard/organizer` pointing to it | `/api/events/my-events/`, `/api/chat/bookings/?role=organizer`, `/api/scheduling/requests/?role=organizer`, `/api/scheduling/bookings/?role=organizer` |
| [Event page](Event-Page.dc.html) | The event listing | `/events/:id` | `/api/events/events/:id/`, and `POST /api/tickets/tickets/` to reserve |
| [Provider work](Provider-Work.dc.html) | The provider dashboard, and My Events for the three provider roles | `/provider-dashboard`, with `/my-events` pointing to it for those roles | `/api/scheduling/resources/?owner_id=`, `/requests/?role=provider`, `/bookings/?role=provider`, `/calendar/`, plus each role's list from the inventory |
| [Availability](Availability.dc.html) | The four-step wizard | `/provider-availability` | `resources`, `resource-policies`, `availability-rules` and `availability-exceptions` under `/api/scheduling/` |
| [My tickets](My-Tickets.dc.html) | A static heading | `/dashboard/tickets` | `GET /api/tickets/tickets/` |

## Fixes the new screens depend on

These are in [the bug backlog](../../progress/backlog.md). Each one makes a design untrue if it is left.

1. **My work.** Add the event date and draft date to the `/api/events/my-events/` payload. Match requests
   and bookings to drafts through `event_draft`, and to events through `event`, because draft and event
   ids collide. List a published draft as live.
2. **Event page.** Stop returning other buyers' tickets and buyer ids from the event API. Check the
   response status so a missing event reaches the not-found state.
3. **Provider work.** Send `start_at` and `end_at` to the calendar, and `provider_message` with a decline.
   Add the event name to the booking serializer. Show a load failure as an error, never as "not set up".
4. **Availability.** Send `frequency: 'weekly'` with an `effective_start_date`, and
   `exception_type: 'blackout'`. Show a failed delete as an error. Say "Organizers can find you" only
   when the provider has a display name and at least one weekly window.
5. **My tickets.** A ticket row needs its event's name, date and venue, and `TicketSerializer` returns
   only the event id (`backend/main/tickets/serializers.py:12`), so add those three read-only fields.

## What the designs leave out on purpose

**The hardcoded FAQ.** It promises a Contact Us page, group discounts and emailed QR tickets that do not
exist. Good to know replaces it, built from the event's real refund, age, seating and access fields.

**Other buyers' tickets on the event page.** The Reserve card replaces them.

**Stock images.** An event with no banner shows a plain dark header.

**"Guests attending".** The stored number is a plan, so the page says "Planned for about 200 guests".

**The dashed Preview menus and "In the app this opens" messages.** They exist only in the prototype.

## How to prove it

1. Each screen's browser test covers its main path at 1280 and 390 pixels wide, on a database copy.
2. My work shows the true date and provider status for 5 seeded events, where
   [today's dashboard](../my-work-before-and-after.png) shows "No date set" on all 5.
3. A new provider adds a weekly window, reaches "Organizers can find you", and appears in an
   organizer's search.
4. The event API response contains no other buyer's ticket or id.
5. Every feature in the table below works on the built screen.

## Every feature the current screens have, and its new home

| Current screen | Feature | New design | Where |
|---|---|---|---|
| My Events | Create link for each role | My Work | Navbar and empty state |
| My Events | Draft: Resume | My Work | Event detail |
| My Events | Draft: Delete with confirm | My Work | Event detail |
| My Events | Published: View and Open | My Work | Event detail |
| My Events | Draft and published counts | My Work | Filter tabs |
| My Events | Loading, error with Try again, empty | My Work | Page states |
| My Events | Artist: booking requests with bid | Provider Work | My bookings tab |
| My Events | Artist: Open chat, or Chat unavailable | Provider Work | My bookings tab |
| My Events | Artist statuses Successful, Rejected | Provider Work | My bookings tab |
| My Events | Service: offerings with category, price, rating | Provider Work | My offerings tab |
| My Events | Venue: listings with address, capacity, price | Provider Work | My venues tab |
| My Events | Empty text per role | Provider Work | Each listing tab |
| Event page | Banner image | Event Page | Poster |
| Event page | Category, name, date, venue | Event Page | Poster |
| Event page | About text | Event Page | Main column |
| Event page | Event image | Event Page | Main column |
| Event page | What's included | Event Page | Main column |
| Event page | Date and time | Event Page | Good to know |
| Event page | Venue name and address | Event Page | Poster and Where |
| Event page | Guest count, without calling it attendance | Event Page | Good to know |
| Event page | Theme | Event Page | Good to know |
| Event page | Loading and not found | Event Page | Page states |
| Organizer dashboard | Scheduling | My Work | Page header |
| Organizer dashboard | Messages | My Work | Page header |
| Organizer dashboard | Pending and confirmed work | My Work | Requests and Bookings tabs |
| Organizer dashboard | Add Providers, Find Providers | My Work | Event detail |
| Organizer dashboard | Cancel a booking with confirm | My Work | Provider row |
| Organizer dashboard | Message a provider | My Work | Provider row |
| Organizer dashboard | Open a request or booking | My Work | Provider row and lists |
| Organizer dashboard | Bid or final amount | My Work | Provider row |
| Organizer dashboard | Booking notes | My Work | Provider row |
| Organizer dashboard | Browse artists when empty | My Work | Empty state |
| Provider dashboard | Set Availability | Provider Work | Page header |
| Provider dashboard | Accept | Provider Work | Request card |
| Provider dashboard | Propose: start, end, rate, message | Provider Work | Request card |
| Provider dashboard | Decline with a reason | Provider Work | Request card |
| Provider dashboard | Expiry countdown | Provider Work | Request card |
| Provider dashboard | Awaiting and previous requests | Provider Work | Requests tab |
| Provider dashboard | Active and past bookings | Provider Work | Bookings tab |
| Provider dashboard | Calendar, next 30 days | Provider Work | Calendar tab |
| Provider dashboard | Setup warning | Provider Work | Page state |
| Provider dashboard | View full details | Provider Work | Request card |
| Availability | Display name, city, country, timezone | Availability | Your profile |
| Availability | Booking mode, all 3 | Availability | How you take bookings |
| Availability | Notice, horizon, cancellation window | Availability | How you take bookings |
| Availability | Allow reschedule, require message | Availability | How you take bookings |
| Availability | Add and delete weekly windows | Availability | Weekly availability |
| Availability | Add and delete blackout dates | Availability | Blackout dates |
| Availability | Back to dashboard when finished | Availability | Page foot |
| Ticket buyer | Page exists and names tickets | My Tickets | Now lists real reservations |
