# Organizer loops board

What the Attica organizer loops promise, whether each is delivered, and where the proof is. The
organizer brings every other party to the event, so the first finish line is one whole event: a
new organizer books a venue, an artist and a service provider, each of whom accepts from their
own login, then publishes, and a ticket buyer reserves a ticket. Rows F, A, D, O, P and E make
up that finish line. Row R-1 then keeps simplifying the create-event flow. Rows L follow it, and
Stripe test payment (L-5) is planned once every finish-line row is green.

| Row | What must be true | Status | What showed it | Step |
|---|---|---|---|---|
| [F-1](f-1-loop-system.md) | the loops run from one board | done | The board, shared rules and five loop prompts are live, and Loop 1 took F-2 through one full tick. | 1 |
| [F-2](f-2-browser-tests-log-in.md) | browser tests really log in | done | Commit `201ec9a`: the suite logs in, with 7 passed, 1 stale marker and 1 skipped. | 2 |
| [F-3](f-3-known-bugs-fixed.md) | the eight known create-event bugs are fixed | todo | Bug 1 is fixed in `70720ce`. Django on `loop/bugs` passes 71 of 73, with bugs 5 and 6 red. Bugs 7 and 8 are still in the code, and bugs 3 and 4 are not re-checked. | 2 |
| [F-4](f-4-every-party-can-log-in.md) | each of the five parties can log in with the right role | done | Commit `70720ce`: five roles reach their dashboards. The 53 dev users with no role still wait for a separate database yes. | 2 |
| [F-5](f-5-provider-dashboard-refresh.md) | provider dashboards survive a refresh | done | Commit `9af2ba9`: provider dashboards survive a reload. | 2 |
| [F-6](f-6-bookable-dates-keep-coming.md) | bookable dates keep rolling forward | in progress | Commit `559c4c0`, run on the main database at 18:26: slots reach 2027-02-20 for 16 of 18 listings. Blxckie and R1 have no availability rule. | 2 |
| [F-7](f-7-old-wizard-measured.md) | the old wizard's friction is measured | done | Median of 5 runs at commit 0fc6dad: 9 screens, 29 clicks, 15 questions, 5.45 seconds. | 2 |
| [F-8](f-8-publish-keeps-accepted-requests.md) | publish keeps accepted requests | in progress | Commit `4ffe455`: a request with no hold survives publish and can be held again. The 200-guest case waits on P-1, and the transition table has not been rerun. | 2 |
| [F-9](f-9-buyers-cannot-edit-ticket-truth.md) | buyers cannot edit ticket truth | in progress | Commit `ae9e672`: buyers cannot set paid or move a ticket. The transition table has not been rerun. | 2 |
| [F-10](f-10-run-out-holds-free-their-slot.md) | run-out holds free their slot | in progress | Commit `c65dbda`: a lapsed hold frees its slot. The transition table has not been rerun. | 2 |
| [F-11](f-11-deleting-keeps-bookings-and-tickets.md) | deleting an event keeps its bookings and tickets | todo | Not started. Required before E-1. | 2 |
| [F-12](f-12-bookings-complete-only-once-started.md) | bookings complete only once started | todo | Not started. Required before E-1. | 2 |
| [F-13](f-13-chat-and-pages-read-roles.md) | chat and pages read roles | todo | Not started. Chat and two pages still read `user_type`. Required before P-2. | 2 |
| [F-14](f-14-maintenance-worker-writes-slots.md) | the maintenance worker writes slots | todo | Not started. Slots are extended by hand until this is done. | 2 |
| [F-15](f-15-publish-tells-organizer-what-it-skipped.md) | publish tells the organizer what it skipped | todo | Not started. Required before P-1. | 2 |
| [F-16](f-16-paid-tickets-stay-on-record.md) | paid tickets stay on record | todo | Not started. Deleting a paid ticket returns 204, and quantity 0 returns 201. | 2 |
| [F-17](f-17-review-screen-shows-real-booking-state.md) | the review screen shows the real booking state | todo | Not started. `ListingReview.jsx:70` labels approved requests Confirmed. Required before P-1. | 2 |
| [F-18](f-18-run-out-holds-keep-a-true-record.md) | run-out holds keep a true record | todo | Not started. A released hold loses its real expiry time, and its audit row and notifications name people who did nothing. After the finish line. | 2 |
| [F-19](f-19-only-owners-change-listings.md) | only owners change vendors, services and vendor bookings | todo | Any login can delete another account's vendor, service or booking today, and vendor bookings are readable with no login. Required before P-1. | 2 |
| [F-28](f-28-sign-up-cannot-grant-admin.md) | sign-up cannot grant admin | todo | Not started. A test account that sent role `ADMIN` at sign-up read the scheduling ops logs and renamed another provider's listing. No account on the main database holds that role. Required before O-1. | 2 |
| [F-30](f-30-every-account-has-a-profile-row.md) | every account has a profile row | todo | Not started. 50 of the 82 accounts on the main database have no profile row, so their profile request returns 404. | 2 |
| [F-35](f-35-provider-onboarding-keeps-its-answers.md) | provider onboarding keeps its answers | todo | Not started. Provider bios and genres are never saved, and the Availability, Pricing and Capacity steps show an empty card. | 2 |
| [F-20](f-20-service-request-form-saves.md) | service request form saves | todo | Required before P-3. | 2 |
| [F-21](f-21-request-links-open-the-request.md) | request links open the request | todo | Required before P-1. | 2 |
| [F-25](f-25-published-event-keeps-its-address.md) | published event keeps its address | todo | Required before O-3. | 2 |
| [F-26](f-26-dashboard-totals-count-real-bookings.md) | dashboard totals count real bookings | todo | Required before E-1. | 2 |
| [F-22](f-22-sentry-token-out-of-template.md) | sentry token out of template | todo | Needs the owner to rotate the token in Sentry. | 2 |
| [F-23](f-23-published-events-stay-published.md) | published events stay published | todo | Built and waiting for a yes. Nothing waits on it. | 2 |
| [F-24](f-24-zooming-keeps-the-chosen-address.md) | zooming keeps the chosen address | todo | After the finish line. | 2 |
| [F-27](f-27-deleting-a-published-draft-keeps-requests.md) | deleting a published draft keeps requests | todo | After the finish line, and before real users. | 2 |
| [F-29](f-29-deleting-an-event-keeps-open-requests.md) | deleting an event keeps open requests | todo | After the finish line, and before real users. | 2 |
| [F-37](f-37-booking-notifications-open-the-booking.md) | booking notifications open the booking | todo | Required before P-1. | 2 |
| [A-1](a-1-whole-event-mapped.md) | the whole event is drawn from the real code, with every party | done | At commit `e86185c`, 21 of 50 state changes work, 14 are broken and 15 are missing. The swimlane and the failed hold on screen are proved. The high-level design update is owed until its folder's 12 uncommitted files are committed. | 3 |
| [D-1](d-1-design-foundation.md) | the first-event screens share one design foundation | todo | The `the-design-system` plans exist and none has started. | 4 |
| [D-2](d-2-calendar-flow-designed.md) | you have approved the calendar-style create flow | todo | The corridor journey describes it. No design exists yet. | 4 |
| [O-1](o-1-sign-up-sign-in.md) | a new organizer can sign up and sign in | done | Commit `970f84d`: a new organizer signs up, finishes onboarding and signs back in on the new design, in 3 of 3 browser runs. A sign-up asking for `ADMIN` returns 400. Django passes 144 of 144. | 5 |
| [O-2](o-2-home-and-navigation.md) | home and navigation lead an organizer to their work | todo | `HomePage.jsx` and `NavBar.jsx` exist. Not yet walked as an organizer. | 5 |
| [O-3](o-3-create-event.md) | an organizer creates an event from the calendar | todo | The eight-step wizard works on its main path, with the known bugs in F-3. | 5 |
| [P-1](p-1-venue.md) | an organizer books a venue, and its manager accepts | todo | Waits on O-3, A-1, F-5, F-6, F-8, F-15, F-19 and F-37. A real accept works for 1 attendee, and capacity still has to count bookings. | 5 |
| [P-2](p-2-artist.md) | an organizer books an artist, and the artist accepts | todo | 10 artists are listed. The wizard tells every provider the event has 1 attendee (`ProviderCard.jsx:122`). | 5 |
| [P-3](p-3-service-provider.md) | an organizer books a service provider, and they accept | todo | 5 vendors are listed and 2 accounts hold the service provider role. | 5 |
| [P-4](p-4-ticket-buyer.md) | a ticket buyer reserves a ticket to the published event | todo | Waits on P-3 and F-9. The Buy Tickets and Select buttons have no click handler, and the buyer dashboard is static text. No payment is taken in this row. | 5 |
| [E-1](e-1-whole-event-proof.md) | one test proves the whole event, with all five parties | todo | Waits on P-4, F-11 and F-12, plus every row before them. | 5 |
| [R-1](r-1-friction-loop.md) | creating an event keeps getting simpler until it stops improving | todo | Waits on E-1. The baseline to beat is 9 screens, 29 clicks, 15 questions, 5.45 seconds. | 6 |
| [L-1](l-1-tour-creation.md) | an organizer creates a tour | todo | After the first finish line. | 7 |
| [L-2](l-2-profile.md) | an organizer manages their profile | todo | After the first finish line. | 7 |
| [L-3](l-3-posts.md) | an organizer creates a post | todo | After the first finish line. | 7 |
| [L-4](l-4-harness-takes-a-loop.md) | your own harness runs one loop | todo | The harness journey has 17 plans and none started. | 7 |
| [L-5](l-5-real-ticket-payment.md) | a ticket buyer pays with a Stripe test card | todo | Planned once every first-finish-line row is green. `checkout/views.py` simulates payment and only empties the cart. | 7 |

## Dropped

Nothing dropped.
