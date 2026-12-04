import { test, expect, type Page } from '@playwright/test';

/**
 * Stage 05 routes.json: 18 Part 1 routes; compatibility routes are separate below.
 * Run ONLY with an isolated config (no globalSetup, webServer or storageState)
 * against an explicitly supplied local frontend. The default config seeds/logs in
 * through a backend and must not be used. This file starts no servers.
 * Preparation only: browser execution is not evidence until this suite is run.
 * Scope gaps: no real auth, writes, live chat, external maps/media, purchases or
 * full role/access-control matrix. Empty feed/search-start are intentional states.
 */
type Role = 'GUEST' | 'EVENT_ORGANIZER' | 'TICKET_BUYER' | 'ARTIST' | 'SERVICE_PROVIDER' | 'VENUE_MANAGER';
type Replies = Record<string, unknown>;
type Smoke = {
  route: string;
  path: string;
  role: Role;
  destination?: string;
  api?: Replies;
  /** Also asked for above 860 px, where the desktop layout shows more on the same route. */
  wide?: Replies;
  ready: (page: Page) => Promise<void>;
};
const heading = (name: string) => async (page: Page) => {
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
};
const text = (value: string) => async (page: Page) => {
  await expect(page.getByText(value, { exact: true })).toBeVisible();
};
const both = (...checks: Smoke['ready'][]) => async (page: Page) => {
  for (const check of checks) await check(page);
};

// Copied/minimally extended from provider-profile-media-states (501),
// redesign-event-page (41), redesign-provider-dashboard (41/51/31/81),
// message-inbox (901), and redesign-provider-availability (301).
// Those specs do not export fixtures; importing them would register their tests.
const artist = { id: 501, owner: 99, name: 'Fixture Sample Artist',
  bio: 'Synthetic profile for portrait fallback checks.', profile_image: null,
  follower_count: 0, is_following: false, availability: {}, genres: "Jazz" };
const event = { id: 41, user: 71, organizer: 71, name: 'Sample Rooftop Evening',
  date: '2026-12-12', start_date: '2026-12-12T16:00:00Z', end_date: '2026-12-12',
  start_time: '2026-12-12T16:00:00Z', end_time: '23:00:00', location: null,
  venue: '12 Sample Street, Rosebank, Gauteng', guest_count: 200,
  notes: 'An evening of sample music.', category: 'Concert', is_draft: false,
  status: 'published', base_price: '150.00', currency: 'ZAR', access_type: 'public',
  features: [], your_reserved_count: 0, max_tickets_per_buyer: 10 };
const venue = { id: 41, name: 'Fixture venue', address: 'Fixture address', capacity: 50,
  price: '125', description: 'Synthetic venue description.', features: [], images: [],
  reviews: [], rating: 0, listed_date: '2026-11-01', agent_name: 'Fixture host' };
const service = { id: 51, name: 'Fixture offering', category_name: 'Fixture category',
  price: '125', rating: 0, description: 'Synthetic service description.',
  location_tags: 'Testville', reviews: [], amenities: [], policies: [], gallery: [],
  vendor: { id: 72, username: 'fixture-provider', name: 'Fixture provider', service_count: 1, rating: 0 } };
const room = { id: 901, organizer: 71, organizer_username: 'fixture-self', vendor: 72,
  vendor_username: 'fixture-provider', event: 81, event_name: 'Synthetic evening', messages: [] };
const resource = { id: 301, owner: 71, resource_type: 'artist', display_name: 'Synthetic Sound',
  timezone: 'Africa/Johannesburg', city: 'Testville', country: 'South Africa', is_active: true };
const myEvents = { '/api/events/my-events/': { drafts: [], published: [event] },
  '/api/scheduling/requests/': [], '/api/scheduling/bookings/': [], '/api/chat/bookings/': [] };
const organizerReady = both(heading('My work'), heading(event.name));
const artistApi = { '/api/artists/artists/501/': artist,
  '/api/artists/artists/501/posts/': [], '/api/artists/artists/501/portfolio/': [],
  '/api/artists/artists/501/events/': [], '/api/scheduling/reviews/': [], '/api/scheduling/resources/': [],
  '/api/accounts/social-posts/': { results: [], has_more: false } };

const part1: Smoke[] = [
  { route: '/', path: '/', role: 'GUEST', ready: heading('Your event, perfectly planned') },
  { route: '/', path: '/', role: 'EVENT_ORGANIZER',
    api: { '/api/accounts/social-posts/': { results: [], has_more: false } },
    ready: both(heading('Welcome back, Fixture-self'), heading('No posts in your feed yet')) },
  { route: '/artists', path: '/artists', role: 'EVENT_ORGANIZER',
    api: { '/api/artists/genres/': [], '/api/artists/artists/': [artist] },
    ready: both(heading('Explore artists for your next event'), text(artist.name)) },
  { route: '/artists/:id', path: '/artists/501', role: 'EVENT_ORGANIZER', api: artistApi,
    ready: heading(artist.name) },
  { route: '/dashboard/organizer', path: '/dashboard/organizer', destination: '/my-events',
    role: 'EVENT_ORGANIZER', api: myEvents, ready: organizerReady },
  { route: '/dashboard/tickets', path: '/dashboard/tickets', role: 'TICKET_BUYER',
    api: { '/api/tickets/tickets/': [{ id: 900, event: 41, event_name: event.name,
      event_date: event.date, event_venue: event.venue, quantity: 1, payment_status: 'reserved' }] },
    ready: both(heading('My tickets'), async page => {
      await expect(page.getByRole('region', { name: 'Your tickets' }).getByRole('link'))
        .toHaveAttribute('href', '/events/41');
      await expect(page.getByRole('region', { name: 'Your tickets' })).toContainText(event.name);
    }) },
  { route: '/dm/:roomId', path: '/dm/901', role: 'EVENT_ORGANIZER',
    api: { '/api/chat/rooms/901/': room, '/api/chat/rooms/901/messages/': [] },
    wide: { '/api/chat/rooms/list/': [room] },
    ready: both(heading('fixture-provider'), async page => {
      await expect(page.getByPlaceholder('Type a message...')).toBeVisible();
    }) },
  { route: '/events/:id', path: '/events/41', role: 'TICKET_BUYER',
    api: { '/api/events/events/41/': event },
    ready: both(heading(event.name), heading('About this event'), async page => {
      await expect(page.getByRole('button', { name: 'Reserve a ticket', exact: true })).toBeVisible();
    }) },
  { route: '/events/new', path: '/events/new', role: 'EVENT_ORGANIZER',
    api: { '/api/events/event-drafts/': [], '/api/scheduling/resources/': [], '/api/scheduling/requests/': [] },
    ready: async page => {
      await expect(page.getByRole('main', { name: 'Week calendar' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Next week', exact: true })).toBeVisible();
    } },
  { route: '/locations/:id', path: '/locations/41', role: 'EVENT_ORGANIZER',
    api: { '/api/locations/locations/41/': venue, '/api/locations/locations/41/similar/': [],
      '/api/locations/locations/41/recommendations/': [] },
    ready: both(heading(venue.name), heading('About this Venue'), text(venue.description)) },
  { route: '/login', path: '/login', role: 'GUEST', ready: both(heading('Log in to Attica'), async page => {
    await expect(page.getByLabel('Username', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
  }) },
  { route: '/my-events', path: '/my-events', role: 'EVENT_ORGANIZER', api: myEvents, ready: organizerReady },
  { route: '/onboarding', path: '/onboarding', role: 'EVENT_ORGANIZER',
    ready: both(heading("Welcome! Let's set up your profile"), async page => {
      await expect(page.getByRole('progressbar', { name: 'Onboarding progress' })).toBeVisible();
    }) },
  ...(['ARTIST', 'SERVICE_PROVIDER', 'VENUE_MANAGER'] as const).flatMap(role => [
    { route: '/provider-availability', path: '/provider-availability', role,
      api: { '/api/scheduling/resources/': [{ ...resource,
        resource_type: role === 'ARTIST' ? 'artist' : role === 'VENUE_MANAGER' ? 'venue' : 'vendor' }],
      '/api/scheduling/resource-policies/': [], '/api/scheduling/availability-rules/': [],
      '/api/scheduling/availability-exceptions/': [] },
      ready: both(heading('Availability'), async page => {
        await expect(page.getByLabel('Display name', { exact: true })).toHaveValue('Synthetic Sound');
        await expect(page.getByLabel('City', { exact: true })).toHaveValue('Testville');
      }) },
    { route: '/provider-dashboard', path: '/provider-dashboard', role,
      api: { '/api/scheduling/resources/': [{ id: 81, display_name: 'Fixture resource' }],
        '/api/scheduling/requests/': [], '/api/scheduling/bookings/': [] },
      ready: both(heading(`${role === 'ARTIST' ? 'Artist' : role === 'VENUE_MANAGER' ? 'Venue Manager' : 'Service Provider'} work`),
        text('No booking requests awaiting your reply.')) },
  ]),
  { route: '/register', path: '/register', role: 'GUEST', ready: both(heading('Create your account'), async page => {
    await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeVisible();
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  }) },
  { route: '/search', path: '/search', role: 'EVENT_ORGANIZER', ready: both(heading('Search Attica'), async page => {
    const input = page.getByPlaceholder('Search artists, events, services…', { exact: true });
    await expect(input).toBeVisible();
    await expect(page.locator('form').filter({ has: input }).getByRole('button', { name: 'Search', exact: true })).toBeVisible();
  }) },
  { route: '/services', path: '/services', role: 'EVENT_ORGANIZER',
    api: { '/api/vendors/categories/': [], '/api/vendors/services/': [service] },
    ready: both(heading('Find trusted vendors for your event'), text(service.name)) },
  { route: '/services/:id', path: '/services/51', role: 'EVENT_ORGANIZER',
    api: { '/api/vendors/services/51/': service,
      '/api/vendors/services/51/availability/': { unavailable_dates: [], timeslots: [] } },
    ready: both(heading(service.name), heading('About this service'), text(service.description)) },
];

const compatibility: Smoke[] = [
  { route: '/dm', path: '/dm', role: 'EVENT_ORGANIZER', api: { '/api/chat/rooms/list/': [room] },
    ready: async page => {
      const link = page.getByRole('region', { name: 'Conversations' }).getByRole('link');
      await expect(link).toHaveAttribute('href', '/dm/901');
      await expect(link).toContainText('Synthetic evening');
    } },
  { route: '/legacy-bookings/:id', path: '/legacy-bookings/31', role: 'ARTIST',
    // Extend the dashboard's chat-booking 31 using BookingRequestPage's legacy contract.
    api: { '/api/chat/bookings/31/': { id: 31, event_name: 'Fixture artist booking',
      event: 41, organizer: 72, organizer_username: 'fixture-organizer', provider: 71,
      provider_username: 'fixture-self', provider_type: 'artist', status: 'successful',
      bid_amount: '250', currency: 'ZAR', chatroom_id: 71 }, '/api/events/events/41/': event },
    ready: both(heading('Fixture artist booking'), heading('About this event'), heading('Event organizer')) },
];

test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] } });

for (const width of [1440, 1000, 390]) {
  for (const [scope, cases] of [['Part 1', part1], ['Additional compatibility', compatibility]] as const) {
    test.describe(`${scope} / ${width}px`, () => {
      test.use({ viewport: { width, height: 900 } });
      for (const smoke of cases) test(`${smoke.route} / ${smoke.role}`, async ({ page, context, baseURL }, info) => {
        expect(info.config.globalSetup, 'Use an isolated config without backend globalSetup').toBeNull();
        expect(info.config.webServer, 'Use an isolated config without webServer').toBeNull();
        expect(baseURL, 'An existing local frontend baseURL is required').toBeTruthy();
        const origin = new URL(baseURL!).origin;
        expect(['localhost', '127.0.0.1', '[::1]']).toContain(new URL(origin).hostname);
        expect(new URL(origin).protocol).toBe('http:');
        const gaps: string[] = [];
        const seen = new Set<string>();
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        // Never connect to a server socket, including Vite HMR and chat.
        await context.routeWebSocket('**', socket => socket.close());
        const replies: Replies = smoke.role === 'GUEST' ? {} : {
          '/api/accounts/me/': { id: 71, username: 'fixture-self', roles: [smoke.role] },
          '/api/notifications/': [], '/api/notifications/unread-count/': { unread_count: 0 },
        };
        const asked = { ...smoke.api, ...(width > 860 ? smoke.wide : {}) };
        Object.assign(replies, asked);
        await context.route('**/*', async route => {
          const request = route.request();
          const url = new URL(request.url());
          if (url.pathname.startsWith('/api/')) {
            // Both relative fetch and useAxios's hard-coded local API are mocked.
            if (![origin, 'http://127.0.0.1:8000'].includes(url.origin)
              || request.method() !== 'GET' || !Object.hasOwn(replies, url.pathname)) {
              gaps.push(`${request.method()} ${url.origin}${url.pathname}`);
              return route.abort();
            }
            await route.fulfill({ json: replies[url.pathname] });
            seen.add(url.pathname);
            return;
          }
          // Only local frontend documents/assets may leave the browser. Never
          // forward an unrecognised fetch/XHR, media backend request or external URL.
          if (url.origin === origin && request.method() === 'GET'
            && !['fetch', 'xhr'].includes(request.resourceType())
            && !url.pathname.startsWith('/media/')) return route.continue();
          return route.abort();
        });
        await page.addInitScript(({ role, origin }) => {
          if (window.top !== window || location.origin !== origin) return;
          localStorage.clear();
          sessionStorage.clear();
          if (role === 'GUEST') return;
          const access = `e30.${btoa(JSON.stringify({ user_id: 71, exp: 4102444800 }))}.synthetic`;
          localStorage.setItem('tokens', JSON.stringify({ access, refresh: 'synthetic' }));
          localStorage.setItem('currentRole', role);
        }, { role: smoke.role, origin });
        try {
          // Normal browser entry: no history manipulation or component mounting.
          const response = await page.goto(new URL(smoke.path, origin).href);
          expect(response?.ok(), 'Frontend route document must load successfully').toBe(true);
          await expect(page).toHaveURL(new URL(smoke.destination ?? smoke.path, origin).href);
          await smoke.ready(page);
          for (const path of Object.keys(asked)) {
            await expect.poll(() => seen.has(path), { message: `Missing synthetic route evidence: GET ${path}` }).toBe(true);
          }
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
          });
          const size = await page.evaluate(() => ({
            viewport: innerWidth,
            root: document.documentElement.scrollWidth,
            body: document.body.scrollWidth,
            overflow: [...document.querySelectorAll('main *, #root *')].map(el => {
              const r = el.getBoundingClientRect();
              return { name: el.tagName, classes: el.getAttribute('class')?.slice(0, 150), right: Math.round(r.right), width: Math.round(r.width) };
            }).filter(el => el.right > innerWidth + 1).sort((a,b) => b.right - a.right).slice(0, 8)
          }));
          expect(size.root, `Document overflow: ${JSON.stringify(size)}`).toBeLessThanOrEqual(size.viewport);
          expect(size.body, `Body overflow: ${JSON.stringify(size)}`).toBeLessThanOrEqual(size.viewport);
          expect(errors, 'Page runtime errors').toEqual([]);
        } finally {
          await info.attach('synthetic-route-evidence', { contentType: 'application/json', body: JSON.stringify({
            route: smoke.route, entered: smoke.path, destination: smoke.destination ?? smoke.path,
            role: smoke.role, width, fulfilled: [...seen], fixtureGaps: gaps, runtimeErrors: errors,
          }, null, 2) });
          expect(gaps, 'Fixture gaps: add narrow synthetic replies; never accept loading/404/wrong-route as evidence').toEqual([]);
        }
      });
    });
  }
}
