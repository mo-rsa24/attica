# Attica Feature Roadmap

Track implementation progress by checking off items as they ship.

---

## Phase 1 — Follow Graph + Social Feed

### Backend
- [x] `Follow` model (follower → following, [unique constraint](../../Obsidian/Information%20Technology/Database%20Systems/Unique%20Constraint.md#where-to-learn-this)<sub>[1](../../Obsidian/Mathematics/references/textbooks/database-systems/database-systems-textbook.pdf#page=288 "Database systems textbook, section 7-2f, SQL constraints, Works it on the LINE table: the primary key is '(INV_NUMBER, LINE_NUMBER)', and 'CONSTRAINT LINE_UI..."), [2](../../Obsidian/Mathematics/references/textbooks/database-systems/database-systems-textbook.pdf#page=289 "Database systems textbook, section 7-2g, SQL indexes, 'CREATE UNIQUE INDEX P_CODEX ON PRODUCT(P_CODE)' and the 'duplicate value in index' error it raises, th..."), [3](../../Obsidian/Mathematics/references/textbooks/database-systems/database-systems-textbook.pdf#page=286 "Database systems textbook, section 7-2f, SQL constraints, UNIQUE in the ANSI list beside NOT NULL, DEFAULT and CHECK, then 'CONSTRAINT CUS_UI1 UNIQUE (CUS_LN..."), [▶1](https://www.youtube.com/watch?v=w6GzQa9R7-4&t=114s "Hussein Nasser, Concurrent Requests and Unique Keys on Web Applications, Duplicate a key, 1:54 to 2:15, A second insert of the same key refused on a live tab..."), [▶2](https://www.youtube.com/watch?v=w6GzQa9R7-4&t=213s "Hussein Nasser, Concurrent Requests and Unique Keys on Web Applications, Spice things up, 3:33 to 8:29, The same key inserted from concurrent transactions, w..."), [◆](../../goal-setting/learning/projects/attica/architecture-decisions/plans/03-constraints.md "Database constraints: UNIQUE, CHECK, NOT NULL, foreign keys, projects/attica/architecture-decisions, plan 03. Reads 'unique_provider_date' in Attica's models...")</sub>) — pre-existing in `artists` app
- [ ] `GET /api/users/<id>/followers/` — list followers
- [ ] `GET /api/users/<id>/following/` — list following
- [x] `POST /api/artists/<id>/follow/` — follow/unfollow toggle
- [x] Follower / following counts exposed on artist serializer (`follower_count`, `is_following`)
- [x] `GET /api/accounts/social-posts/?following=true` — posts from followed artists
- [x] `NEW_FOLLOWER` notification fired when artist is followed
- [x] `POST_LIKED` notification fired when post is liked
- [x] `POST_COMMENTED` notification fired when post is commented on

### Frontend
- [x] Follow button on artist profile pages (with optimistic update)
- [ ] Follow button on venue profile pages
- [ ] Follow button on organizer public profiles
- [x] Follower count display on artist profile stats bar
- [ ] Followers / following modal lists
- [x] Home feed "For You" / "Following" tabs (filter to followed artists)

---

## Phase 2 — Payments

### Backend
- [ ] Payment provider integration (Stripe / Peach Payments / Yoco)
- [ ] `Payment` model linked to `Booking`
- [ ] `POST /api/checkout/booking/<id>/pay/` — initiate payment
- [ ] [Webhook](../../Obsidian/Information%20Technology/System%20Design/Messaging/Webhook.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=-4Lid7tBr6Y&t=320s "Hussein Nasser, Webhooks Tutorial with Discord and Vanilla Javascript (fetch api), Example, 5:20 to 15:06, Sends messages to a Discord channel through its we..."), [▶2](https://www.youtube.com/watch?v=x_jjhcDrISk&t=90s "ByteByteGo, Top 3 Things You Should Know About Webhooks!, How webhooks work, 1:30 to 2:00, The mechanism, straight after the chapter on polling and long poll..."), [◆](../../goal-setting/learning/system-design/foundations/plans/20-providers-webhook-and-one-key.md "The providers, the webhook, and one key, system-design/foundations, plan 20. The fake payment provider calls back to the corner shop's payment service by web...")</sub> handler for payment confirmation / failure
- [ ] Booking status auto-advances on payment success
- [ ] Invoices / receipts (PDF or email)

### Frontend
- [ ] Payment step on booking confirmation
- [ ] Payment status badge on booking detail
- [ ] Receipt / invoice download link

---

## Phase 3 — Global Search

### Backend
- [x] `GET /api/search/?q=<query>&type=<all|artists|events|services>` — unified search endpoint
- [x] Search across artists (name, bio, genres), events (name, location, category), services

### Frontend
- [x] Search bar in NavBar (desktop + mobile hamburger)
- [x] `⌘K` keyboard shortcut to focus search
- [x] `/search` results page with tabs: All | Artists | Events | Services
- [ ] Highlighted match snippets in results

---

## Phase 4 — Book Venue / Book Vendor Pages

### Frontend
- [ ] `/venues` — venue catalogue (mirrors `/artists`)
- [ ] `/venues/<id>` — venue profile with availability + "Book Venue" button
- [ ] `/venues/<id>/book` — booking request form for venues
- [ ] `/vendors` catalogue with direct "Book Vendor" flow
- [ ] `/vendors/<id>/book` — booking request form for vendors

---

## Phase 5 — Artist Media Portfolio

### Backend
- [x] `ArtistPortfolioItem` model (artist, image, caption) — pre-existing
- [x] `POST /api/artists/<id>/portfolio/` — upload portfolio item (owner only)
- [x] `DELETE /api/artists/<id>/portfolio/<item_pk>/` — delete item (owner only)
- [x] Portfolio items included in artist profile serializer

### Frontend
- [x] Portfolio grid on artist profile (Portfolio tab)
- [x] Upload photo button visible when viewing own profile
- [ ] Lightbox viewer for media items
- [ ] Video link / audio embed support

---

## Phase 6 — Event Ticket Purchase

### Backend
- [ ] Ticket inventory model (capacity, tiers, price)
- [ ] `POST /api/tickets/purchase/` — purchase tickets
- [ ] QR code generation for tickets
- [ ] `GET /api/tickets/my-tickets/` — buyer's ticket list

### Frontend
- [ ] Ticket tiers display on event detail page
- [ ] Purchase flow (quantity select → payment)
- [ ] My Tickets page with QR codes
- [ ] Ticket check-in scanner (organizer view)

---

## Phase 7 — Chat from Booking Context

### Backend
- [x] `POST /api/chat/rooms/with/<username>/` — find or create room between two users (pre-existing)
- [x] `resource_owner_username` added to `BookingSerializer` and `BookingRequestSerializer`

### Frontend
- [x] "Message the other party" button on booking detail page (`/booking-detail/:id`)
- [ ] "Message organizer" button on provider dashboard booking row
- [ ] Pre-populated room context showing booking summary in chat sidebar

---

## Phase 8 — Onboarding Flows

### Frontend
- [x] `/onboarding` — role-aware multi-step wizard (Artist / Venue / Service / Organizer flows)
- [x] Step-by-step: Basics (name, photo) → Role-specific details → Done
- [x] Profile picture upload in Basics step
- [x] Organizer: preferred event types selector
- [x] Artist: bio + genres step
- [ ] Direct navigation from `/onboarding` after registration (auto-redirect)
- [ ] Profile completeness indicator (progress bar / percentage)
- [ ] "Complete your profile" prompt on dashboard when incomplete

---

## Phase 9 — Social Notification Types

### Backend
- [x] `NEW_FOLLOWER` — fires on follow action
- [x] `POST_LIKED` — fires on like toggle (when liking, not unliking)
- [x] `POST_COMMENTED` — fires on comment create
- [ ] `EVENT_REMINDER` notification N hours before event
- [ ] Notification preferences model (opt in/out per type)

### Frontend
- [ ] Notification preference settings page

---

## Phase 10 — Public Organizer Profiles

### Backend
- [x] `GET /api/accounts/users/<id>/` — public user profile endpoint (any user)

### Frontend
- [x] `/organizers/:id` — public profile page (name, roles, posts)
- [ ] Past events grid on organizer profile
- [ ] Follow button on organizer profile
- [ ] "Events by this organizer" section on event detail page

---

## Phase 11: Brand Makeover (after launch)

The owner chose on 2026-11-23 to do the full makeover after launch and to improve the styling now.

### Design
- [ ] Three brand directions in Claude Design, each with an original logo, colours, type, icons and a real Attica screen
- [ ] A full design system built from the chosen direction
- [ ] Every screen in the app redesigned in Claude Design

### Frontend
- [ ] New logo and browser icon in place of the temple image and Vite's default icon
- [ ] New tokens and components rolled out across all 58 routes

---

## Phase 12: Styling Pass (before launch, after the first whole event)

Starts when board row E-1 proves one organizer can run a whole event. It uses the approved design
tokens and shared components in `frontend/src/components/ui/`, and comes before the brand makeover.

### Design
- [ ] My Events in Claude Design
- [ ] The event page in Claude Design
- [ ] The organizer and provider dashboards in Claude Design

### Frontend
- [ ] Build each approved screen with the shared components

---

## Completed

_(Phase items move here once fully done and tested)_
