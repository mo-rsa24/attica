# Can each of Attica's five parties log in and reach their own working page?

Planning needs to know which parties can use the app today. All five log in through the real form, and none has a fully working dashboard. The organizer's dashboard shows only an error, the three provider roles share one page that loses its data on a refresh, and the ticket buyer's page is a heading with nothing behind it.

## What is in here

Five full-page screenshots, one dashboard per party, and the table of verdicts they support.

## The verdicts

| Party | Account | Verdict | Failed requests on the dashboard |
|---|---|---|---|
| Organizer | `test_organizer` (id 72) | fails | `GET /api/events/my/` returns 404, sent twice per load, on both a direct load and an in-app arrival |
| Service provider | `kamo.provider` (id 40) | partly | Direct load or refresh: `GET /api/scheduling/resources/?owner_id=undefined` returns 500, sent twice. In-app arrival: none |
| Venue manager | `lerato.venue` (id 41) | partly | Same 500 on direct load or refresh. In-app arrival: none |
| Artist | `ayanda.artist` (id 39) | partly | Same 500 on direct load or refresh. In-app arrival: none |
| Ticket buyer | `thabo.buyer` (id 42) | partly | None. The page requests no ticket data at all |

**What the verdicts mean**

"Works" needs a login, real content on the party's own dashboard and no failed requests. "Partly" means the login worked and some requests fail or content is missing. "Fails" means the login failed or the dashboard is unusable.

**What sits behind each failure**

The organizer dashboard calls `/api/events/my/` at `frontend/src/EventOrganizerDashboard.jsx:252`, and the backend has no such route. The check at lines 258 and 259 turns that 404 into "Failed to fetch data" and replaces the whole page, so the 7 events this account owns never appear. The route `/api/events/my-events/` exists and `frontend/src/MyEventsPage.jsx:367` uses it.

The provider page builds its first request from `user?.id` at `frontend/src/ProviderDashboard.jsx:291`, and line 318 leaves `user` out of the callback's dependencies. On a direct load the request goes out before the user has loaded, so it carries `owner_id=undefined`, and `backend/main/scheduling/views.py:118` raises a `ValueError` that becomes a 500. The browser then never sends the requests and bookings calls at lines 301 and 308, and the `catch` at line 313 hides the failure.

`/dashboard/service`, `/dashboard/venue` and `/dashboard/artist` each redirect to the shared `/provider-dashboard` (line 6 of `ServiceProviderDashboard.jsx`, `VenueManagerDashboard.jsx` and `ArtistDashboard.jsx`).

`frontend/src/TicketBuyerDashboard.jsx` is 8 lines of static text with no data request. On the published event 48, the "Buy Tickets" button (`frontend/src/EventListingPage.jsx:127`) has no React click handler on itself or any ancestor, no native event listener, and no enclosing form or link. The "Select" button at line 120, which renders when an event has tickets, has no `onClick` in the source either.

`/createEvent` loads for the organizer with no failed requests. Its draft is only created when "Get started" is clicked (`frontend/src/CreateEventPage.jsx:60` and `:200`), and the run did not click it.

## How the run was done

**The setup**

On 2026-11-22 a headless Chromium browser (Playwright, 1440 by 900) drove the app against a copy of `backend/main/db.sqlite3`. A settings module imported `main.settings`, pointed the database at the copy, and replaced Redis with the local-memory cache and the in-memory channel layer. The five accounts received a temporary password on the copy only.

**The command**

```bash
# from a scratch folder holding the database copy, prove_settings.py and the two walk scripts
cd backend/main && PYTHONPATH=<scratch>:. DJANGO_SETTINGS_MODULE=prove_settings \
  daphne -b 127.0.0.1 -p 8000 main.asgi:application
cd frontend && npm run dev -- --port 5173 --strictPort
cd <scratch> && node prove.cjs && node prove2.cjs
```

**What the browser did**

Each account used a fresh browser context and the real `/login` form, then opened its dashboard. The login submit was the only click. The second script reached each dashboard through the app's router and then by a direct load, which is how the difference between the two arrivals was measured. No request other than the login changed anything.

## The screenshots

### Organizer dashboard

<a href="organizer-dashboard.png"><img src="organizer-dashboard.png" width="200" alt="Organizer dashboard showing only the text Failed to fetch data and a Try Again button"></a>

**What it shows**

The page body holds only "Failed to fetch data" and a "Try Again" button, under the normal navigation bar.

**What it lets you say**

An organizer cannot see their events or bookings on this dashboard today.

**What it cannot say**

Whether the rest of the organizer's flow works. `/createEvent` opened, and nothing past its first screen was run.

### Service provider dashboard

<a href="service-provider-dashboard.png"><img src="service-provider-dashboard.png" width="200" alt="Provider dashboard with zero requests, zero bookings and a profile not set up warning"></a>

**What it shows**

The shared provider page after a direct load: three counters at 0, a warning that the marketplace profile is not set up, and an empty requests tab.

**What it lets you say**

The page renders for this role. This account owns 0 marketplace resources on the copy, so its zeros and its warning are correct.

**What it cannot say**

Whether a provider with real bookings sees them after a refresh. The missing calls were observed, and the effect on an account with data is read from the source because none of the three test accounts has any.

### Venue manager dashboard

<a href="venue-manager-dashboard.png"><img src="venue-manager-dashboard.png" width="200" alt="The same provider dashboard, labelled Venue Manager, with zero counts"></a>

**What it shows**

The same shared page with the role badge reading "Venue Manager", and nothing specific to managing a venue.

**What it lets you say**

A venue manager reaches a generic provider page. This account owns 0 marketplace resources on the copy.

**What it cannot say**

Whether venue-specific features exist elsewhere in the app. Only the dashboard route was opened.

### Artist dashboard

<a href="artist-dashboard.png"><img src="artist-dashboard.png" width="200" alt="The same provider dashboard, labelled Artist, with zero counts"></a>

**What it shows**

The same shared page with the role badge reading "Artist".

**What it lets you say**

An artist reaches the generic provider page. This account owns 0 marketplace resources on the copy.

**What it cannot say**

Whether the artist's profile or booking pages work. Only the dashboard route was opened.

### Ticket buyer dashboard

<a href="ticket-buyer-dashboard.png"><img src="ticket-buyer-dashboard.png" width="200" alt="Ticket Buyer Area heading with the line View your purchased tickets and an empty page below"></a>

**What it shows**

The heading "Ticket Buyer Area", the line "View your purchased tickets." and an empty page.

**What it lets you say**

A ticket buyer has no way to see tickets on this page, whatever they own, because it requests none. This account holds 0 of the 2 tickets on the copy.

**What it cannot say**

What a click on "Buy Tickets" does at runtime, since it was never clicked. The finding rests on reading the button's handlers in the live page.

## Where this came from

**Held since 2026-11-22.** Records which parties can reach a working page today, as input to the planning walk; kept until a plan names it.

The four screenshots with a person's photo in the header show the same image, a person in a graduation gown, on accounts with no profile picture set. No screenshot shows an email address, phone number or secret.
