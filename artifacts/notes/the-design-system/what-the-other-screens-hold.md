# What the other screens hold

This is every section, field, action and state of My Events, the event page, the organizer dashboard, the provider dashboard, availability and the ticket buyer dashboard, so their redesign in Claude Design loses nothing and copies nothing fake. It was read from `loop/organizer` at commit `8f4f7c3`, including uncommitted edits. Nothing was run, so every "fails" below comes from comparing frontend and backend code.

Bare `:n` means a line in that screen's file. `B/` = `backend/main/`. Frontend files are in `frontend/src/`.

**P-4: confirmed, with one correction.** Select (`EventListingPage.jsx:120`) and Buy Tickets (`:127`) have no handler, and `TicketBuyerDashboard.jsx:2-9` is static. The correction: Select does not sit on ticket types. It sits on each buyer's existing `Ticket` record (`B/tickets/models.py:5-9`).

**All five routes use only `requireAuth`** (`App.jsx:71-75`), so any logged-in user can open any of them. Role only changes the nav links (`utils/roleWorkspace.js:74-89`) and the content below.

---

## 1. My Events: `/my-events` (`MyEventsPage.jsx`)

**Sections:** hero (eyebrow, title, description, create button), error banner, then the role's list or empty state.

| | Organizer | Artist | Service provider | Venue manager |
|---|---|---|---|---|
| Eyebrow / title | My events / Keep building your experiences | My bookings / Track your artist bookings | My offering / Manage your offerings | My venues / Manage your venue listings |
| Create link | Create event → `/createEvent` | Create tour guide → `/create/artist` | Create offering → `/create/service` | Provide new venue → `/create/venue` |
| Load (GET) | `/api/events/my-events/` | `/api/chat/bookings/?role=provider&provider_type=artist` | `/api/vendors/by-username/:username/` (`services[]`) | `/api/locations/locations/?owner=:id` |
| List heading | Drafts "n in progress"; Published "n live" | Booking Requests "n total" | Published Offerings "n total" | Listed Venues "n total" |
| Row data | `name`, badge (`record_type`/`status`/`is_draft`), `updated_at`\|\|`created_at`, `current_step` | `event_name`, `status`, `proposed_date`\|\|`event_date`, "Bid" = `final_amount`??`bid_amount` + `currency`, `updated_at`\|\|`created_at` | `name`, `category_name`, `price`, `rating` | `name`, `address`, `capacity`, `price`, `updated_at`\|\|`created_at` |
| Row actions | Draft: Delete (confirm, `DELETE /api/events/event-drafts/:id/`), Resume. Published: View and Open, both `/events/:id` | Open chat → `/dm/:chatroom_id`, else "Chat unavailable" | View → `/services/:id` | View → `/locations/:id` |
| Empty title | No events yet | No bookings yet | No offerings yet | No venues yet |

Every empty state repeats the create link. Full copy is at `:32-61`.

**Sort:** newest update first; offerings by id descending (`:455-478`). There are no filters, tabs or search.

**States:**
- Loading: 4 skeleton cards (`:140`).
- Error: banner with "Try again" (`:156`). Messages at `:351`, `:369`, `:379-383`, `:393`, `:401`, `:411`.
- Vendor 404 counts as empty (`:396`).
- Status labels: Draft, Published (`:190`). Artist: Draft, Pending, Successful, Rejected, Cancelled (`:63-69`, `:301`).

**Fake or broken:**
- **Resume nearly always reopens step 1.** Stored steps are `step3` etc. (`context/reactContext.jsx:13`), but the map keys are `1..8` (`:17-30`), so lookup fails and falls back to step 1 (`:194`). The wizard restores a step only on its index route (`ListingWizardLayout.jsx:80`). `review` works.
- **Published drafts stay under Drafts,** labelled Draft with Resume and Delete. The query has no status filter (`B/events/views.py:688`), and `record_type` forces the label (`:189`).
- **Ticket buyer** gets the organizer hero, no button and an empty body (`:333`, `:366-416`). **Admin** gets the same plus a Create event link (`roleWorkspace.js:66`).
- **Artist** sees chat bookings only, not marketplace requests (`:409`). "Create tour guide" sits on a bookings page.

---

## 2. Event page: `/events/:id` (`EventListingPage.jsx`)

The only child component is `FAQItem` (`:7`). Data comes from `GET /api/events/events/:id/`, sent with no auth header (`:58`). Nothing differs by role and there are no owner controls.

| Order | Section | Data (API field) | Action |
|---|---|---|---|
| 1 | Hero | `banner_image`, `category`, `name`, `date`, `location.name`\|\|`venue` | none |
| 2 | Tickets | `tickets[].payment_status` + " Ticket", `tickets[].quantity` | Select (dead) |
| 2b | Tickets, empty | "No tickets are currently available for this event online." | Buy Tickets (dead) |
| 3 | About The Event | `notes`, `image_url` | none |
| 4 | What's Included (only if any) | `features[]` | none |
| 5 | Frequently Asked Questions | hardcoded | expand/collapse (local) |
| 6 | Sidebar: Date & Time | `date`, `start_time` | none |
| 7 | Sidebar: Venue | `location.name`\|\|`venue`, `location.address` | none |
| 8 | Sidebar: Event Info | `guest_count`, `theme` | none |

**States:** "Loading Event..." (`:76`), "Event Not Found" (`:80`). Fallbacks: EVENT, Venue TBD, N/A, "No additional information available.", "Not specified".

**Fake or misleading:**
- **Buy Tickets appears directly under "no tickets available"** and does nothing (`:126-129`).
- **Ticket rows are other buyers' records,** shown as "Reserved Ticket" or "Paid Ticket" (`:117`). The API also exposes each `buyer` id (`B/tickets/serializers.py:12`).
- **All FAQ text is hardcoded** (`:32-50`). It promises a ticket portal, a "Contact Us" page (no such route in `App.jsx:92-151`), group discounts, and emailed QR tickets (no QR or email code found in `B/tickets` or `B/checkout`). The age answer ignores the event's `is_age_restricted`.
- **"{guest_count} Guests Attending"** (`:202`) shows a stored event field, not a count of tickets or attendees.
- **Stock images:** Unsplash hero (`:94`), placehold.co image (`:142`).
- **A 404 does not show "Event Not Found".** There is no `res.ok` check (`:61`), so the error JSON renders as an event with "Invalid Date". The not-found state appears only if fetch or JSON parsing throws.

**In the API but never shown:** `base_price`, `currency`, `tiered_prices`, `refund_policy`, `max_tickets_per_buyer`, `promo_codes`, `is_seated`, `seating_chart`, `is_age_restricted`, `access_type`, `custom_questions`, `end_time` (`B/events/serializer.py:47-86`). **The page displays no price.**

---

## 3. Organizer dashboard: `/dashboard/organizer` (`EventOrganizerDashboard.jsx`)

**Loads (GET, parallel, `:251-256`):** `/api/events/my-events/`, `/api/chat/bookings/?role=organizer`, `/api/scheduling/requests/?role=organizer`, `/api/scheduling/bookings/?role=organizer`.

**Sections:**
1. Header: "Welcome back, {`username`}" and subtitle.
2. Cards: Total Events, Pending Responses, Confirmed, Total Bookings.
3. Tabs: All Bookings, Drafts, Pending, Confirmed, Marketplace Requests (with counts).
4. Content: event cards, or for Marketplace Requests the Booking Requests and Confirmed Bookings lists.

**Data:**
- Event card: `name`, `date`, provider count, Draft tag, "n confirmed", "n pending".
- `BookingCard` (`components/booking/BookingCard.jsx`): `provider_username`, `provider_type`, `status`, `event_name`, `proposed_date`\|\|`event_date`, `final_amount`\|\|`bid_amount`, `currency`, `notes`.
- Request row: `resource_display_name`, `event_title`, `requested_start_at`, `status`.
- Booking row: `resource_display_name`, `start_at`, `end_at`, `status`.

| Action | Result |
|---|---|
| Scheduling / Messages / Create Event | `/scheduling`, `/dm`, `/createEvent` (`:407-421`) |
| Total Events card | `/events` (all events, `:437`) |
| Other three cards | see broken list |
| Tabs | client-side filter on chat bookings |
| Expand/collapse event | local |
| Add Providers (draft) / Find Providers (published) | `/listing/:id/step3`, `/services?event=:id` |
| Cancel on `BookingCard` | confirm, `POST /api/chat/bookings/:id/cancel/` |
| Message | `/dm/:chatroom_id` |
| Request row / Booking row | `/bookings/:id`, `/booking-detail/:id` |
| Browse artists (empty state) | `/artists` |

**States:**
- Spinner (`:368`). Error with "Try Again", which reloads the page (`:376`).
- Empty: "No events yet", "No providers booked yet.", "No booking requests yet.", "No confirmed bookings yet."
- Request labels (`:157-164`): Awaiting response, Approved, Declined, Counter proposed, Withdrawn, Expired.
- `BookingCard` badge labels (`components/booking/BookingStatusBadge.jsx:3-148`): Draft, Pending, Confirmed, Declined, Cancelled and others. An unknown status displays as Draft (`:151`).

**Fake or broken:**
- **Every event card shows "No date set".** The my-events payload has no `date` or `data` (`B/events/serializer.py:221-232`; `:81`).
- **Draft cards can show another event's bookings.** Draft ids come from `EventDraft`, but `booking.event` points at `Event` (`:323`, `:554`; `B/chat/models.py:141`). Matching ids also collide as React keys (`:560`).
- **Marketplace bookings never appear on event cards,** so such an event reads "0 providers / No providers booked yet." (`:81`, `:143`, `:554`).
- **Marketplace bookings cannot be cancelled here.** The branch at `:336` needs `resource` or `source_request`, which chat bookings lack (`B/chat/serializers.py:134-161`), and the marketplace row has no button.
- **Three summary cards ignore their filter.** Once any marketplace record exists, all open the Marketplace tab (`:308-310`). Card totals include marketplace records but tab counts mostly do not.
- **"Confirmed Bookings" lists every status** in a green pill, including cancelled (`:517`, `:220`).
- Failed marketplace fetches silently show as zero (`:273-280`).

---

## 4a. Provider dashboard: `/provider-dashboard` (`ProviderDashboard.jsx`)

**Loads (GET):** `/api/scheduling/resources/?owner_id=:id`, `/api/scheduling/requests/?role=provider`, `/api/scheduling/bookings/?role=provider`. The Calendar tab also calls `/api/scheduling/calendar/`.

**Sections:**
1. Header: "{Role} Workspace", "My Dashboard", Set Availability.
2. Cards: Pending requests, Active bookings, Total requests.
3. Setup warning if there is no resource.
4. Tabs: Requests (Awaiting your response, Previous requests), Bookings (active, Past bookings), Calendar (Next 30 days).

**Data:**
- Request card: `event_title`, `organizer_username`, `status`, `requested_start_at`, `requested_end_at`, `expires_at`, `message`.
- Booking row: `event_name`, `start_at`, `status`.
- Calendar row: `title`\|\|`type`, `start_at`.

| Action | Result |
|---|---|
| Accept | `POST /api/scheduling/requests/:id/approve/` |
| Propose different terms | modal: start, end, optional rate, message; `POST /api/scheduling/requests/:id/counter/` |
| Decline, then Confirm decline | `POST /api/scheduling/requests/:id/decline/` |
| View full details (non-pending) | `/bookings/:id` |
| Booking row | `/booking-detail/:id` |
| Set Availability / Set up now | `/provider-availability` |

**States:**
- Loading text at `:259` and `:421`. Inline action error at `:129`.
- Empty: "No booking requests yet.", "No active bookings.", "No calendar events in the next 30 days.", "Set up your availability profile to see your calendar."
- Expiry: "Expires in Xh Ym" or "Expired".
- Badge labels as in section 3. Active means `hold`, `confirmed`, `in_progress` (`:334`).

**Role:** only the eyebrow differs: Artist, Service Provider, Venue Manager, or Provider (`:40-52`).

**Fake or broken:**
- **Calendar tab always reads empty.** It sends `start_date`/`end_date` (`:240`), the API requires `start_at`/`end_at` (`B/scheduling/serializers.py:834-835`), and the 400 is swallowed (`:244`). Its colour keys also never match the API's `booking`/`request` types (`B/scheduling/services.py:2665`, `:2679`).
- **Decline reason is discarded.** The UI sends `message` (`:171`); the API reads `provider_message` (`B/scheduling/serializers.py:791`).
- **Booking titles always show "Booking #id".** The API has no `event_name` (`:218`; `B/scheduling/serializers.py:644-680`).
- **Load failures are hidden** (`:322-323`) and can show the false "profile is not set up" warning.

## 4b. Availability: `/provider-availability` (`ProviderAvailabilityPage.jsx`)

A four-step wizard with a progress bar. Loads (GET): `resources/?owner_id=`, `availability-rules/`, `resource-policies/?resource=`, all under `/api/scheduling/`.

| Step | Fields (API name) | Save action |
|---|---|---|
| 1 Marketplace profile | `display_name`*, `city`, `country`, `timezone` (4 options) | `POST /resources/` or `PATCH /resources/:id/` |
| 2 Booking policy | `booking_mode` (Approval required, Instant, Hybrid), `min_notice_hours`, `max_horizon_days`, `cancellation_window_hours`, `allow_reschedule`, `require_message_for_request` | `POST /resource-policies/` or `PATCH /resource-policies/:id/` |
| 3 Weekly availability | day, From, To; list of `weekdays`, `local_start_time`, `local_end_time` | Add `POST /availability-rules/`; Delete `DELETE /availability-rules/:id/` |
| 4 Blackout dates | From, To, reason; list of `start_at`, `end_at`, `reason` | Add `POST /availability-exceptions/`; Delete `DELETE /availability-exceptions/:id/` |

Back and Continue move between steps. Finish setup shows "You're all set!" with "Go to my dashboard".

**States:** loading text (`:584`), inline errors per step, per-button spinners, success screen (`:589`). There is no empty message for rules or blackouts.

**Fake or broken:**
- **Add window always fails.** It sends `frequency: 'WEEKLY'` and no `effective_start_date` (`:271-279`). The model needs `weekly` and a required date (`B/scheduling/models.py:136`, `:148`).
- **Add blackout always fails.** It sends `'BLACKOUT'` (`:429`); the valid value is `blackout` (`B/scheduling/models.py:180`).
- **"You're all set!" is unconditional** (`:594-596`, `:666`). It claims organizers can now discover you, but search returns only resources with availability windows (`B/scheduling/services.py:2520`).
- **Deletes ignore server errors.** The row disappears even on failure (`:298-302`, `:451-455`).
- **Role:** resource type ignores the active role; `ARTIST` wins for multi-role users (`:8-18`).
- **Multi-resource owners get merged data.** The API ignores `?resource=` on policies and exceptions (`B/scheduling/views.py:141-212`), and the page takes the first resource (`:556`).

---

## 5. Ticket buyer dashboard: `/dashboard/tickets` (`TicketBuyerDashboard.jsx`)

- **Sections:** heading "Ticket Buyer Area" (`:5`), text "View your purchased tickets." (`:6`).
- **Data, actions, states:** none. No fetch, loading, empty or error handling.
- **Fake:** the whole screen. It implies purchased tickets can be viewed, but none are shown.
- **Backend already available, unused by any frontend file:** `GET` and `POST /api/tickets/tickets/`. GET returns only the caller's tickets; POST sets the buyer (`B/tickets/views.py:12-17`). `payment_status` is read-only and defaults to `reserved`.

---

## Unknown

- Runtime behaviour, since nothing was run.
- Whether deleting a published draft affects its published event.
- Whether `/events/:id` should show unpublished events. The retrieve queryset does not filter by status (`B/events/views.py:94-95`).
