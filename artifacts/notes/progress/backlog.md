# Bug backlog for the organizer loops

Bugs found while the first finish line is frozen. A bug belongs here when an organizer can still
finish one whole event without the fix: sign up, create the event, book a venue, an artist and a
service provider, publish, and have a buyer reserve a ticket. A bug that stops that path goes to the
owner as a board question instead, under the rule in [the shared rules](prompts/shared-rules.md).

The next route picks these up after row E-1 passes.

| Date | What breaks | Where | Found by |
|---|---|---|---|
| 2026-11-23 | F-18: a run-out hold records the release time as its end, and its audit row and notifications name a person instead of the system | `backend/main/scheduling/services.py:1722` | Loop 1 triage |
| 2026-11-23 | F-22: `.env.example` may hold a live Sentry token. Question 17 stays open for the owner to rotate it | `.env.example` | Loop 1 triage |
| 2026-11-23 | F-24: zooming or dragging the step 4 map after choosing an address replaces that address | `frontend/src/components/InteractiveMap.jsx:34` | Loop 1 triage |
| 2026-11-23 | F-27: deleting a published draft deletes the accepted requests still linked to it. Fix before merging `loop/bugs` or `loop/organizer`, which both contain commit `4ffe455` | `backend/main/scheduling/models.py:317` | Loop 1 triage |
| 2026-11-23 | F-29: deleting an event deletes its open booking requests | `backend/main/scheduling/models.py:310` | Loop 1 triage |
| 2026-11-23 | F-30: 50 of the 82 accounts in the main database have no profile row, so the profile page returns 404 for them. Row O-1 fixes new accounts on `loop/organizer` | `backend/main/users/models.py:90` | Loop 1 triage |
| 2026-11-23 | F-32: a non-provider creating a service gets a 500 instead of a 403 | `backend/main/vendors/views.py:362` | Loop 1 triage |
| 2026-11-23 | F-33: the vendor profile edit screen saves to a route that does not exist and hides the failure | `frontend/src/VendorProfileEdit.jsx:24` | Loop 1 triage |
| 2026-11-23 | F-34: Send Request on a service page posts to a route that does not exist and shows nothing | `frontend/src/RequestToBook2.jsx:7` | Loop 1 triage |
| 2026-11-23 | F-35: provider onboarding never sends the bio, and its Availability, Pricing and Capacity steps render empty | `frontend/src/OnboardingPage.jsx:215` | Loop 1 triage |
| 2026-11-23 | F-36: the site navigation covers the Booking Summary button on wizard steps 3, 4, 5, 6 and 8 | `frontend/src/ListingStep6.jsx:37` | Loop 1 triage |
| 2026-11-23 | F-39: Request Booking on a vendor profile stays hidden until it is rebuilt on scheduling | `frontend/src/VendorProfile.jsx:231` | Loop 1 triage |
| 2026-11-23 | F-40: Total Bookings still counts expired requests | `frontend/src/EventOrganizerDashboard.jsx:304` | Loop 1 triage |
| 2026-11-23 | A vendor's bookings list ignores the vendor in its address and returns all of the user's vendor bookings | `backend/main/vendors/views.py:530` | Loop 1, while building F-31 |
| 2026-11-23 | Accepting a provider's new time on a draft keeps the old time, so publishing books the time the provider declined. Read in the code, not run. Row P-1 fixes this, by the owner's answer to board question 43 | `backend/main/scheduling/services.py:1153` and `:1889` | Loop 3, while drawing the workspace design |
