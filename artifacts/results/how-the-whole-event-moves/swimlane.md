# The whole event, step by step

Back to [how the whole event moves](README.md). Each row is one numbered box on
[the swimlane](whole-event-swimlane.png). `Code` is relative to `backend/main/` or `frontend/src/`,
and `services.py` means the one in `scheduling/`.

| Step | Who | What happens | Code | Result |
|---|---|---|---|---|
| 1 | Organizer | Starts an event draft | `events/views.py:226` | works |
| 2 | Organizer | Requests a venue, artist and caterer, always for 1 guest | `components/booking/ProviderCard.jsx:122` | BROKEN |
| 3 | Venue | Accepts the request | `BookingRequestPage.jsx:364` | works |
| 4 | Artist | Accepts the request | `BookingRequestPage.jsx:364` | works |
| 5 | Service provider | Accepts the request | `BookingRequestPage.jsx:364` | works |
| 6 | Organizer | Starts a 30-minute hold, which is optional | `components/booking/MockCheckoutSheet.jsx:54` | works |
| 7 | Nobody (no scheduler) | Hold runs out and its slot stays taken | `services.py:1901` | BROKEN |
| 8 | Organizer | Review labels every accepted request Confirmed | `ListingReview.jsx:70` | BROKEN |
| 9 | Organizer | Publishes the event | `events/views.py:503` | works |
| 10 | Organizer | No live hold: no booking, no message, no retry | `services.py:1924` | BROKEN |
| 11 | Venue | Live hold: booking confirmed | `services.py:685` | works |
| 12 | Artist | Live hold: booking confirmed | `services.py:685` | works |
| 13 | Service provider | Live hold: booking confirmed | `services.py:685` | works |
| 14 | Ticket buyer | Opens the published event | `App.jsx:101` | no change |
| 15 | Ticket buyer | Clicks Buy Tickets and nothing happens | `EventListingPage.jsx:127` | missing |
| 16 | Ticket buyer | Reserved ticket exists through the API only | `tickets/views.py:15` | missing |
