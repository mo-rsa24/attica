# Organizer loops board

What the Attica organizer loops promise, whether each is delivered, and where the proof is. The
organizer brings every other party to the event, so the first finish line is one whole event: a
new organizer books a venue, an artist and a service provider, each of whom accepts from their
own login, then publishes, and a ticket buyer reserves a ticket. Rows F, A, D, O, P and E make
up that finish line. Row R-1 then keeps simplifying the create-event flow. Rows L follow it, and
Stripe test payment (L-5) is planned once every finish-line row is green.

| Row | What must be true | Status | What showed it | Step |
|---|---|---|---|---|
| [F-1](f-1-loop-system.md) | the loops run from one board | todo | Nothing built yet. The PhD project's board and rules are the pattern to copy. | 1 |
| [F-2](f-2-browser-tests-log-in.md) | browser tests really log in | todo | `create-event.spec.ts:27` writes `authTokens`, while `AuthProvider.jsx:7` reads `tokens`. | 2 |
| [F-3](f-3-known-bugs-fixed.md) | the eight known create-event bugs are fixed | todo | The organizer dashboard shows only Failed to fetch data (bug 1). Django passes 44 of 46, with bugs 5 and 6 red. Bugs 7 and 8 are still in the code. Bugs 3 and 4 are not re-checked. | 2 |
| [F-4](f-4-every-party-can-log-in.md) | each of the five parties can log in with the right role | todo | All five test accounts log in on a copy of the database. 53 of 82 dev users hold no role, and two role systems are both enforced. | 2 |
| [F-5](f-5-provider-dashboard-refresh.md) | provider dashboards survive a refresh | todo | A direct load sends `owner_id=undefined`, the API returns 500 and the page shows zeros (`ProviderDashboard.jsx:318`, `scheduling/views.py:118`). | 2 |
| [F-6](f-6-bookable-dates-keep-coming.md) | bookable dates keep rolling forward | todo | The dev database has slots through 2026-11-26 and none after. Nothing runs `materialize_availability_slots` on a schedule. | 2 |
| [F-7](f-7-old-wizard-measured.md) | the old wizard's friction is measured | done | Median of 5 runs at commit 0fc6dad: 9 screens, 29 clicks, 15 questions, 5.45 seconds. | 2 |
| [A-1](a-1-whole-event-mapped.md) | the whole event is drawn from the real code, with every party | todo | A real accept works for 1 attendee on a database copy. The wizard always sends 1, and 200 is refused or dropped. No state machine follows an event across all five parties. | 3 |
| [D-1](d-1-design-foundation.md) | the first-event screens share one design foundation | todo | The `the-design-system` plans exist and none has started. | 4 |
| [D-2](d-2-calendar-flow-designed.md) | you have approved the calendar-style create flow | todo | The corridor journey describes it. No design exists yet. | 4 |
| [O-1](o-1-sign-up-sign-in.md) | a new organizer can sign up and sign in | todo | `Register.jsx`, `Login.jsx` and `OnboardingPage.jsx` exist. Not yet walked as a new user. | 5 |
| [O-2](o-2-home-and-navigation.md) | home and navigation lead an organizer to their work | todo | `HomePage.jsx` and `NavBar.jsx` exist. Not yet walked as an organizer. | 5 |
| [O-3](o-3-create-event.md) | an organizer creates an event from the calendar | todo | The eight-step wizard works on its main path, with the known bugs in F-3. | 5 |
| [P-1](p-1-venue.md) | an organizer books a venue, and its manager accepts | todo | 3 venues are listed. A real accept works for 1 attendee. All 2,602 slots hold capacity 1, so 200 attendees is refused or dropped. | 5 |
| [P-2](p-2-artist.md) | an organizer books an artist, and the artist accepts | todo | 10 artists are listed. The wizard tells every provider the event has 1 attendee (`ProviderCard.jsx:122`). | 5 |
| [P-3](p-3-service-provider.md) | an organizer books a service provider, and they accept | todo | 5 vendors are listed and 2 accounts hold the service provider role. | 5 |
| [P-4](p-4-ticket-buyer.md) | a ticket buyer reserves a ticket to the published event | todo | The Buy Tickets and Select buttons in `EventListingPage.jsx` have no click handler, and the buyer dashboard is 8 lines of static text. No payment is taken in this row. | 5 |
| [E-1](e-1-whole-event-proof.md) | one test proves the whole event, with all five parties | todo | Waits on F-2, F-4, F-5, F-6, O-1 to O-3 and P-1 to P-4. | 5 |
| [R-1](r-1-friction-loop.md) | creating an event keeps getting simpler until it stops improving | todo | Waits on E-1. The baseline to beat is 9 screens, 29 clicks, 15 questions, 5.45 seconds. | 6 |
| [L-1](l-1-tour-creation.md) | an organizer creates a tour | todo | After the first finish line. | 7 |
| [L-2](l-2-profile.md) | an organizer manages their profile | todo | After the first finish line. | 7 |
| [L-3](l-3-posts.md) | an organizer creates a post | todo | After the first finish line. | 7 |
| [L-4](l-4-harness-takes-a-loop.md) | your own harness runs one loop | todo | The harness journey has 17 plans and none started. | 7 |
| [L-5](l-5-real-ticket-payment.md) | a ticket buyer pays with a Stripe test card | todo | Planned once every first-finish-line row is green. `checkout/views.py` simulates payment and only empties the cart. | 7 |

## Dropped

Nothing dropped.
