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
| [F-3](f-3-known-bugs-fixed.md) | the eight known create-event bugs are fixed | done | Commit `77394b4`. All eight bugs have a test that fails before the fix and passes after. | 2 |
| [F-4](f-4-every-party-can-log-in.md) | each of the five parties can log in with the right role | done | Commit `70720ce`: five roles reach their dashboards. The 53 dev users with no role still wait for a separate database yes. | 2 |
| [F-5](f-5-provider-dashboard-refresh.md) | provider dashboards survive a refresh | done | Commit `9af2ba9`: provider dashboards survive a reload. | 2 |
| [F-6](f-6-bookable-dates-keep-coming.md) | bookable dates keep rolling forward | done | Commit `559c4c0`. All 16 active listings have slots to at least 2027-03-06. Blxckie and R1 are inactive with no availability rule, so the page keeps that check open. | 2 |
| [F-7](f-7-old-wizard-measured.md) | the old wizard's friction is measured | done | Median of 5 runs at commit 0fc6dad: 9 screens, 29 clicks, 15 questions, 5.45 seconds. | 2 |
| [F-8](f-8-publish-keeps-accepted-requests.md) | publish keeps accepted requests | done | Commit `4ffe455`. Both transition rows work, the second on `loop/organizer` after P-1. | 2 |
| [F-9](f-9-buyers-cannot-edit-ticket-truth.md) | buyers cannot edit ticket truth | done | Commit `ae9e672`. All seven ticket rows work in the rerun at `f36c531`. | 2 |
| [F-10](f-10-run-out-holds-free-their-slot.md) | run-out holds free their slot | done | Commit `c65dbda`. The transition row works in the rerun at `f36c531`. | 2 |
| [F-11](f-11-deleting-keeps-bookings-and-tickets.md) | deleting an event keeps its bookings and tickets | done | Commit `37fb640`: deleting an event with a booking or ticket returns 409. | 2 |
| [F-12](f-12-bookings-complete-only-once-started.md) | bookings complete only once started | done | Commit `d8a4463`: completing a booking before it starts returns 400. | 2 |
| [F-13](f-13-chat-and-pages-read-roles.md) | chat and pages read roles | done | Commit `7fdd242`: chat and the provider label follow `roles`. | 2 |
| [F-14](f-14-maintenance-worker-writes-slots.md) | the maintenance worker writes slots | done | Commit `2b2a6a7`: the worker adds missing slots 90 days ahead. | 2 |
| [F-15](f-15-publish-tells-organizer-what-it-skipped.md) | publish tells the organizer what it skipped | done | Commit `a925114`: publish names each accepted request it skipped. | 2 |
| [F-16](f-16-paid-tickets-stay-on-record.md) | paid tickets stay on record | done | Commit `b564d69`: paid tickets stay on record, and quantity 0 is refused. | 2 |
| [F-17](f-17-review-screen-shows-real-booking-state.md) | the review screen shows the real booking state | done | Commit `76075a0`: an unheld provider is no longer called Confirmed. | 2 |
| [F-18](f-18-run-out-holds-keep-a-true-record.md) | run-out holds keep a true record | todo | Not started. A released hold loses its real expiry time, and its audit row and notifications name people who did nothing. After the finish line. | 2 |
| [F-19](f-19-only-owners-change-listings.md) | only owners change vendors, services and vendor bookings | done | Commit `31161a6`: only owners and admins change vendor records. | 2 |
| [F-28](f-28-sign-up-cannot-grant-admin.md) | sign-up cannot grant admin | done | Commit `8211d99`: sign-up refuses `ADMIN` and unknown roles. | 2 |
| [F-30](f-30-every-account-has-a-profile-row.md) | every account has a profile row | todo | Not started. 50 of the 82 accounts on the main database have no profile row, so their profile request returns 404. | 2 |
| [F-35](f-35-provider-onboarding-keeps-its-answers.md) | provider onboarding keeps its answers | todo | Not started. Provider bios and genres are never saved, and the Availability, Pricing and Capacity steps show an empty card. | 2 |
| [F-20](f-20-service-request-form-saves.md) | service request form saves | done | Commit `06dc675`: the form tells the organizer why it cannot book. | 2 |
| [F-21](f-21-request-links-open-the-request.md) | request links open the request | done | Commit `9638d29`: request links open the request. | 2 |
| [F-25](f-25-published-event-keeps-its-address.md) | published event keeps its address | done | Commit `d36f1ac`: a published event keeps its step 4 address. | 2 |
| [F-26](f-26-dashboard-totals-count-real-bookings.md) | dashboard totals count real bookings | done | Commit `daa519d`: the dashboard cards count marketplace records. | 2 |
| [F-22](f-22-sentry-token-out-of-template.md) | sentry token out of template | done | The owner revoked the token, and `.env.example` holds empty values. | 2 |
| [F-23](f-23-published-events-stay-published.md) | published events stay published | done | Commit `a8e4f4c`: `is_draft` changes only when an event is published. | 2 |
| [F-24](f-24-zooming-keeps-the-chosen-address.md) | zooming keeps the chosen address | todo | After the finish line. | 2 |
| [F-27](f-27-deleting-a-published-draft-keeps-requests.md) | deleting a published draft keeps requests | done | Commit `c671ccf`: a published draft with accepted requests cannot be deleted. | 2 |
| [F-29](f-29-deleting-an-event-keeps-open-requests.md) | deleting an event keeps open requests | todo | After the finish line, and before real users. | 2 |
| [F-37](f-37-booking-notifications-open-the-booking.md) | booking notifications open the booking | done | Commit `f36c531`: booking notifications open the booking. | 2 |
| [F-31](f-31-vendor-bookings-stay-private.md) | vendor bookings stay private | done | Commit `67584d8`: a stranger reads 0 of 5 bookings and 0 of 3 requests. | 2 |
| [F-38](f-38-total-bookings-leaves-out-dead-requests.md) | Total Bookings leaves out dead requests | done | Commit `c3c275a`: Total Bookings reads 5 for `test_organizer`, down from 7. | 2 |
| [A-1](a-1-whole-event-mapped.md) | the whole event is drawn from the real code, with every party | done | At commit `e86185c`, 21 of 50 state changes work, 14 are broken and 15 are missing. The swimlane and the failed hold on screen are proved. The high-level design update is owed until its folder's 12 uncommitted files are committed. | 3 |
| [D-1](d-1-design-foundation.md) | the first-event screens share one design foundation | done | Commit `c725302` on `loop/design`: one token file, with 19 of 19 contrast pairs and 42 of 42 component checks passing. | 4 |
| [D-2](d-2-calendar-flow-designed.md) | you have approved the calendar-style create flow | done | The owner approved the clickable flow on the private canvas, and the field map places all 33 wizard fields. | 4 |
| [D-3](d-3-start-to-finish-storyboard.md) | the whole create-event journey is designed from empty calendar to live page | done | The owner approved the one-panel workspace at version `1795398261-03e8` (board question 40). The prototype publishes in 6 clicks against the old wizard's 19 and passes 52 logic checks. Tablet widths and keyboard-only use are checked during O-3. | 4 |
| [D-4](d-4-new-navigation-bar.md) | a navigation bar leads each party to their work | done | The owner approved version `1795395860-f990` (board question 37). The bar drops from 129 to 64 pixels and puts Create event one click from home. Row O-2 builds it. | 4 |
| [O-1](o-1-sign-up-sign-in.md) | a new organizer can sign up and sign in | done | Commit `970f84d`: a new organizer signs up, finishes onboarding and signs back in on the new design, in 3 of 3 browser runs. A sign-up asking for `ADMIN` returns 400. Django passes 144 of 144. | 5 |
| [O-2](o-2-home-and-navigation.md) | home and navigation lead an organizer to their work | done | Commit `34a782f`: Create event is 1 click from home at 1280 and 390 px, all five roles reach their menu links, and the old wizard's friction stays at 29 clicks and 15 questions. | 5 |
| [O-3](o-3-create-event.md) | an organizer creates an event from the calendar | done | Commit `4f58152`: an organizer publishes from a calendar slot at five widths and by keyboard alone. The required-only path takes 8 clicks against the old wizard's 19. Django passes 176 of 176, and the browser suite passes 76 with 2 skipped. | 5 |
| [P-1](p-1-venue.md) | an organizer books a venue, and its manager accepts | done | Commit `40b6ec2`: a 200-guest event requests a venue, its manager accepts from their own login, and publishing creates one confirmed booking. An accepted new time is the time booked. Django passes 198 of 198, and the browser suite passes 90 with 2 skipped. | 5 |
| [P-2](p-2-artist.md) | an organizer books an artist, and the artist accepts | done | Commit `f3aed1d`: an artist proposes R 6,500 from their own login against a listed R 8,500, and the confirmed booking carries that price. Django passes 207 of 207, and the browser suite passes 99 with 2 skipped. | 5 |
| [P-3](p-3-service-provider.md) | an organizer books a service provider, and they accept | done | Commit `4f27c21`: a venue manager, an artist and a caterer each accept from their own login, and one event holds 3 confirmed bookings with each party's status on the panel and the calendar. Django passes 208 of 208, and the browser suite passes 102 with 2 skipped. | 5 |
| [P-4](p-4-ticket-buyer.md) | a ticket buyer reserves a ticket to the published event | done | Commit `0732bfa`: a buyer reserves, sees the ticket in My tickets, and the organizer sees the count, in [the ticket buyer evidence](../../artifacts/results/can-a-buyer-reserve-a-ticket/README.md). | 5 |
| [E-1](e-1-whole-event-proof.md) | one test proves the whole event, with all five parties | done | Commit `0572660`: one test runs a new organizer to a reserved ticket, and its database check prints 1 event, 3 bookings and 1 reserved ticket, in [the whole event evidence](../../artifacts/results/can-one-organizer-run-a-whole-event/README.md). | 5 |
| [R-1](r-1-friction-loop.md) | creating an event keeps getting simpler until it stops improving | todo | Waits on E-1. The baseline to beat is 9 screens, 29 clicks, 15 questions, 5.45 seconds. | 6 |
| [L-1](l-1-tour-creation.md) | an organizer creates a tour | todo | After the first finish line. | 7 |
| [L-2](l-2-profile.md) | an organizer manages their profile | todo | After the first finish line. | 7 |
| [L-3](l-3-posts.md) | an organizer creates a post | todo | After the first finish line. | 7 |
| [L-4](l-4-harness-takes-a-loop.md) | your own harness runs one loop | todo | The harness journey has 17 plans and none started. | 7 |
| [L-5](l-5-real-ticket-payment.md) | a ticket buyer pays with a Stripe test card | todo | Planned once every first-finish-line row is green. `checkout/views.py` simulates payment and only empties the cart. | 7 |
| [C-1](c-1-claude-and-codex-one-board.md) | Claude and Codex work from one board without editing the same file | done | Commits `6bcf576` and `2be2e79` lock and free file claims, and Codex fixed a real bug that Claude reviewed in commit `525a699`. | 8 |
| [C-2](c-2-codex-blackout-fix.md) | Codex's blackout fix is merged and proven in a browser | done | Commit `5b66035`: a provider adds a blackout date and the request returns 201, in [the blackout evidence](../../artifacts/results/can-a-provider-add-a-blackout-date/README.md). | 8 |
| [C-3](c-3-codex-reads-the-shared-rules.md) | Codex reads the shared rules | done | `~/.codex/AGENTS.md` names the claim rule and the worktree, and a cold `codex exec` run answered all 4 rule questions right, against 1 of 4 without it. | 8 |
| [C-4](c-4-codex-weekly-availability.md) | a provider can add weekly availability | done | Commit `028593b`: step 3 of the availability page returns 201. | 8 |
| [C-5](c-5-weekly-window-timezone.md) | a weekly window opens at the hours the provider typed | done | Commit `1aecfa4`: a Johannesburg 09:00 to 17:00 window opens at those hours, against 11:00 to 19:00 before. | 8 |
| [C-6](c-6-direct-load-keeps-one-profile.md) | a direct load shows the provider's profile | done | Commit `b93ef17`: saving after a direct load updates the one profile instead of making a second. | 8 |
| [C-7](c-7-blackout-local-hours.md) | a blackout covers the hours the provider typed | done | Commit `f74256e`: 00:30 to 17:00 in Johannesburg is stored as those hours and shown as typed. | 8 |
| [C-8](c-8-all-set-only-when-true.md) | the finish screen says "all set" only when it is true | done | Commit `7bebff0`: with no weekly window it names what is missing and leads back to step 3. | 8 |
| [C-9](c-9-wide-availability-design.md) | the availability page has a wide-screen design | done | A private Claude Design board and its source in the repo. | 8 |
| [C-10](c-10-one-page-two-columns.md) | the availability page is one page in two columns | done | Commit `495d113`: four cards at once, each saving on its own, stacked at phone width. | 8 |
| [C-11](c-11-week-as-day-columns.md) | the week shows each window under its day | done | Commit `eba1eea`: seven day columns, add and remove, and a refused delete keeps the window. | 8 |
| [C-12](c-12-readiness-label-and-blackouts.md) | the header says truthfully whether the provider can be booked | done | Commit `a26785d`: label, notice and a blackout list that reports failed deletes and loads. | 8 |
| [C-13](c-13-one-save-button.md) | one button saves the profile and booking rules | done | Commit `7f4cb2c`: both saved from one press, and a partial failure says which half was kept. | 8 |
| [C-14](c-14-failed-load.md) | a failed load says so | done | Commit `41096c2`: an error and a retry replace the empty form, so no second profile can be saved. | 8 |
| [C-15](c-15-server-refuses-bad-windows.md) | the server refuses bad weekly windows | done | Commit `7ada6a7`: backwards and overlapping windows get 400 and the page says why. | 8 |
| [C-17](c-17-no-moving-records.md) | a provider cannot move a record onto another profile | done | Commit `f087fe8`: the move gets 403 for windows, blackouts, booking rules and slots. | 8 |
| [C-16](c-16-save-after-expiry.md) | a save still works after the sign-in token expires | done | Commit `ed921bc`: the page renews the token and resends once. | 8 |
| [C-18](c-18-review-ownership.md) | only a review's author can change or delete it | done | Commit `fe9ddec`: a stranger gets 403 for both. | 8 |

## Dropped

Nothing dropped.
