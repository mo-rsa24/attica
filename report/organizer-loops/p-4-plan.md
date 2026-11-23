# P-4 plan: a ticket buyer reserves a ticket to the published event

Back to [row P-4](p-4-ticket-buyer.md).

This row is done when a buyer finds a published event, reserves a ticket from its page, sees it in My tickets, and the organizer sees the reserved count on the event. The first ticket is reserved, so this row adds no payment code. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

The screens follow the Reserve card in [the event page design](../../artifacts/notes/the-design-system/other-screens-design/Event-Page.dc.html) and [the My tickets design](../../artifacts/notes/the-design-system/other-screens-design/My-Tickets.dc.html). The rest of the event page waits for the styling pass after E-1.

## What is broken today

| What a buyer or organizer meets at commit `4f27c21` | Where |
|---|---|
| The event API returns every buyer's tickets and buyer ids, with no login needed | `EventDetailSerializer`, `backend/main/events/serializer.py:119` |
| The event page's ticket buttons do nothing | `frontend/src/EventListingPage.jsx:120` and `:127` |
| A missing event's error body renders as an event | `frontend/src/EventListingPage.jsx:61` |
| My tickets is a static heading | `frontend/src/TicketBuyerDashboard.jsx` |
| A ticket returns only its event's id | `TicketSerializer`, `backend/main/tickets/serializers.py:12` |
| An invite-only event can be reserved through the API | `TicketSerializer.validate` |
| The organizer cannot see how many tickets are reserved | `frontend/src/components/workspace/EventPanel.jsx` |
| The review gives no warning when an agreed time falls outside the event, and leaves out the price when only the time changed | `reviewRows`, `EventPanel.jsx` |

## The pieces

1. **Correct the review.** A line whose agreed time falls outside the event says so and offers Change event time, without blocking publish. Every "Becomes a booking" line names the price.
2. **Fix the ticket API.** A failing test comes first. The event API stops returning tickets and buyer ids, gains the viewer's own count and an organizer-only reserved count, and a ticket carries its event's name, date and venue. An invite-only event refuses a reservation.
3. **Build the Reserve card.** The event page's ticket section becomes the card: price, limit, stepper, total and Reserve, with reserved and invite-only states. A missing event reaches the not-found state.
4. **Build My tickets.** Real reservations, grouped by event, with loading, error and empty states.
5. **Show the organizer the count.** The live event's Tickets section reads "12 reserved".
6. **Prove it with two logins.** A browser test has a buyer find the event, reserve and see it in My tickets, and the organizer see the count. The row closes under the shared rules.
