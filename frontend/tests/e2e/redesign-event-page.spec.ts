import { test, expect, type Page } from '@playwright/test';
import { shot } from './twoLogins';

/*
 * The public event page at /events/:id, against mocked API routes, at 1280 and
 * 390 pixels. Each case controls exactly what the event API answers, so no real
 * event, buyer or database is touched. Times are read in Johannesburg time.
 */

type Answer = { status: number; body?: unknown };
type Api = { event: Answer; reserve: Answer; calls: string[]; posted: unknown[] };

const ok = (body: unknown): Answer => ({ status: 200, body });

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const FAKE_TOKEN = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
  user_id: 5,
  exp: Math.floor(Date.now() / 1000) + 60 * 60,
})}.signature`;

// A 1 by 1 PNG, so banner and photo URLs load without any real file.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

// Shaped like EventDetailSerializer's answer. The organizer-only and private
// fields are filled on purpose, so the page is shown to leave them out.
const EVENT = {
  id: 41,
  user: 3,
  partner_user: null,
  organizer: 3,
  name: 'Sample Rooftop Evening',
  date: '2026-12-12',
  start_date: '2026-12-12T16:00:00Z',
  end_date: '2026-12-12',
  start_time: '2026-12-12T16:00:00Z',
  end_time: '23:00:00',
  location: null,
  venue: '12 Sample Street, Rosebank, Gauteng',
  budget: '45123.00',
  guest_count: 200,
  theme: 'Summer rooftop, smart casual',
  notes: 'An evening of sample music.\n\nA live band from eight.',
  image_url: null,
  banner_image: null,
  category: 'Concert',
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-02T10:00:00Z',
  is_draft: false,
  status: 'published',
  published_at: '2026-11-02T10:00:00Z',
  base_price: '150.00',
  currency: 'ZAR',
  tiered_prices: null,
  refund_policy: 'full',
  max_tickets_per_buyer: 10,
  promo_codes: [{ id: 1, code: 'SECRETCODE', discount_percentage: '10.00' }],
  is_seated: false,
  seating_chart: null,
  is_age_restricted: false,
  access_type: 'public',
  custom_questions: [{ question: 'Private organizer question?' }],
  features: ['Food Trucks', 'Bar Available', 'Wheelchair Accessible'],
  your_reserved_count: 0,
  reserved_ticket_count: null,
};

// Only what the model requires: no time, place, words, photos or features.
const BARE_EVENT = {
  ...EVENT,
  id: 42,
  name: 'Sample Bare Event',
  start_date: null,
  end_date: null,
  end_time: null,
  venue: null,
  location: null,
  guest_count: null,
  theme: null,
  notes: null,
  category: null,
  features: null,
  refund_policy: '',
};

function freshApi(overrides: Partial<Api> = {}): Api {
  return {
    event: ok(EVENT),
    reserve: { status: 201, body: { id: 900, event: EVENT.id, quantity: 1, payment_status: 'reserved' } },
    calls: [],
    posted: [],
    ...overrides,
  };
}

/** Routes added later win, so `extraRoutes` runs after the catch-all to override it. */
async function openEvent(
  page: Page, api: Api, id: number | string = EVENT.id, extraRoutes: () => Promise<void> = async () => {},
) {
  await page.addInitScript(({ token }) => {
    localStorage.setItem('tokens', JSON.stringify({ access: token, refresh: token }));
    localStorage.setItem('currentRole', 'TICKET_BUYER');
  }, { token: FAKE_TOKEN });
  await page.route((url) => url.pathname.startsWith('/media/'), (route) => (
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL })
  ));
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const sent = route.request();
    const url = new URL(sent.url());
    const method = sent.method();
    api.calls.push(`${method} ${url.pathname}`);
    let answer: Answer = ok([]);
    if (url.pathname === '/api/accounts/me/') answer = ok({ id: 5, username: 'mock-buyer', roles: ['TICKET_BUYER'] });
    else if (method === 'GET' && /^\/api\/events\/events\/[^/]+\/$/.test(url.pathname)) answer = api.event;
    else if (method === 'POST' && url.pathname === '/api/tickets/tickets/') {
      api.posted.push(sent.postDataJSON());
      answer = api.reserve;
    }
    try {
      await route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body ?? {}) });
    } catch {
      // React's development double-mount aborts its first fetches; those need no answer.
    }
  });
  await extraRoutes();
  await page.goto(`/events/${id}`);
}

const ticketCard = (page: Page) => page.getByRole('complementary', { name: 'Tickets' });
const fact = (page: Page, label: string) => page.locator(`[data-fact="${label}"] dd`);
const eventGets = (api: Api) => api.calls.filter((call) => /^GET \/api\/events\/events\//.test(call)).length;

async function noLeaks(page: Page) {
  const text = await page.locator('main.design-root').innerText();
  for (const hidden of ['45123', '45 123', 'SECRETCODE', 'Private organizer question', 'other-buyer', 'Viagogo',
    'Frequently Asked', 'attending', 'Attending', 'TBD', 'Not specified', 'N/A', 'Invalid Date', 'NaN', 'undefined', 'null']) {
    expect(text, `the page shows "${hidden}"`).not.toContain(hidden);
  }
  const sources = await page.locator('main img').evaluateAll((images) => images.map((image) => image.getAttribute('src') || ''));
  expect(sources.filter((src) => /unsplash|placehold/.test(src))).toEqual([]);
}

test.use({ timezoneId: 'Africa/Johannesburg' });

test.describe('public event page', () => {
  test('desktop shows the real fields, Good to know and the ticket card beside the content', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const api = freshApi({ event: ok({ ...EVENT, tickets: [{ id: 7, buyer: 99, buyer_username: 'other-buyer', quantity: 3 }] }) });
    await openEvent(page, api);

    await expect(page.getByRole('heading', { level: 1, name: EVENT.name })).toBeVisible();
    const poster = page.locator('header[data-poster]');
    await expect(poster).toHaveAttribute('data-poster', 'plain');
    await expect(poster).toContainText('Concert');
    await expect(poster).toContainText(/Sat 12 Dec( 2026)?, 18:00 to 23:00/);
    await expect(poster).toContainText('12 Sample Street, Rosebank, Gauteng');

    await expect(page.getByRole('heading', { name: 'About this event' })).toBeVisible();
    await expect(page.getByText('A live band from eight.')).toBeVisible();
    const included = page.getByRole('region', { name: "What's included" });
    await expect(included.getByRole('listitem')).toHaveText(['Food Trucks', 'Bar Available', 'Wheelchair Accessible']);

    await expect(page.locator('[data-fact]')).toHaveCount(7);
    await expect(fact(page, 'Date and time')).toHaveText(/Sat 12 Dec( 2026)?, 18:00 to 23:00/);
    await expect(fact(page, 'Theme')).toHaveText('Summer rooftop, smart casual');
    await expect(fact(page, 'Planned for')).toHaveText('About 200 guests');
    await expect(fact(page, 'Age')).toHaveText('All ages');
    await expect(fact(page, 'Seating')).toHaveText('Open seating');
    await expect(fact(page, 'Entry')).toHaveText('Open to everyone');
    await expect(fact(page, 'Refunds')).toHaveText('Full refund up to 24 hours before');

    const venueCard = page.getByRole('heading', { name: 'Venue', exact: true }).locator('..');
    await expect(venueCard).toContainText('12 Sample Street, Rosebank, Gauteng');

    // The card sits to the right of the main column, as in the design.
    const card = ticketCard(page);
    await expect(card).toContainText(/R\s150/);
    const cardBox = await card.boundingBox();
    const aboutBox = await page.getByRole('heading', { name: 'About this event' }).boundingBox();
    expect(cardBox!.x).toBeGreaterThan(aboutBox!.x + aboutBox!.width);
    expect(cardBox!.width).toBeGreaterThan(300);

    await noLeaks(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shot(page, 'event-page-desktop');
  });

  test('the existing card reserves through the tickets API and says what was reserved', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const api = freshApi({ reserve: { status: 201, body: { id: 900, event: EVENT.id, quantity: 2, payment_status: 'reserved' } } });
    await openEvent(page, api);

    const card = ticketCard(page);
    await card.getByRole('button', { name: 'One ticket more' }).click();
    await expect(card).toContainText(/Total\s*R\s300/);
    await card.getByRole('button', { name: 'Reserve 2 tickets' }).click();
    await expect(card.getByRole('status')).toContainText('2 tickets reserved. No payment is taken in this version.');
    expect(api.posted).toEqual([{ event: EVENT.id, quantity: 2 }]);
    await expect(card.getByRole('link', { name: 'View my tickets' })).toHaveAttribute('href', '/dashboard/tickets');
    // Reserving does not reload the event.
    expect(eventGets(api)).toBeLessThanOrEqual(2);
  });

  test('a phone finds Reserve straight after the poster and can reserve', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const api = freshApi();
    await openEvent(page, api);

    const card = ticketCard(page);
    const reserve = card.getByRole('button', { name: 'Reserve a ticket' });
    await expect(reserve).toBeVisible();
    // Within the first screen, without scrolling, and before the About text.
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const reserveBox = await reserve.boundingBox();
    expect(reserveBox!.y + reserveBox!.height).toBeLessThanOrEqual(844);
    expect(reserveBox!.height).toBeGreaterThanOrEqual(40);
    const aboutBox = await page.getByRole('heading', { name: 'About this event' }).boundingBox();
    expect(aboutBox!.y).toBeGreaterThan(reserveBox!.y);
    const cardBox = await card.boundingBox();
    expect(cardBox!.width).toBeGreaterThan(330);

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shot(page, 'event-page-phone');

    await reserve.focus();
    await page.keyboard.press('Enter');
    await expect(card.getByRole('status')).toContainText('1 ticket reserved');
    expect(api.posted).toEqual([{ event: EVENT.id, quantity: 1 }]);
    await noLeaks(page);
  });

  test('a 404 reaches the not-found state with a way back to events', async ({ page }) => {
    const api = freshApi({ event: { status: 404, body: { detail: 'No Event matches the given query.' } } });
    await openEvent(page, api, 99999999);

    await expect(page.getByRole('heading', { name: 'Event not found' })).toBeVisible();
    await expect(page.getByText('Event Not Found')).toBeVisible();
    await expect(page.getByText('We could not find this event.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events');
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(ticketCard(page)).toHaveCount(0);
  });

  test('a failed load says so and Try again fetches the event again', async ({ page }) => {
    const api = freshApi({ event: { status: 500, body: { detail: 'Server error' } } });
    await openEvent(page, api);

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('This event could not be loaded.');
    await expect(page.getByText('Event not found')).toHaveCount(0);
    await expect(ticketCard(page)).toHaveCount(0);

    const before = eventGets(api);
    api.event = ok(EVENT);
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1, name: EVENT.name })).toBeVisible();
    await expect(ticketCard(page).getByRole('button', { name: 'Reserve a ticket' })).toBeVisible();
    expect(eventGets(api)).toBeGreaterThan(before);
  });

  test('the loading state is shown while the event is on its way', async ({ page }) => {
    const api = freshApi();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await openEvent(page, api, EVENT.id, () => page.route(
      (url) => /^\/api\/events\/events\/\d+\/$/.test(url.pathname),
      async (route) => {
        await held;
        try {
          await route.fallback();
        } catch {
          // An aborted double-mount fetch needs no answer.
        }
      },
    ));
    await expect(page.getByRole('status').filter({ hasText: 'Loading the event' })).toBeAttached();
    await expect(ticketCard(page)).toHaveCount(0);
    release();
    await expect(page.getByRole('heading', { level: 1, name: EVENT.name })).toBeVisible();
  });

  test('values the event does not hold are left out, not filled in', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openEvent(page, freshApi({ event: ok(BARE_EVENT) }), BARE_EVENT.id);

    await expect(page.getByRole('heading', { level: 1, name: BARE_EVENT.name })).toBeVisible();
    await expect(page.locator('header[data-poster]')).toHaveAttribute('data-poster', 'plain');
    await expect(page.locator('main img')).toHaveCount(0);
    for (const missing of ['About this event', "What's included", 'Where', 'Venue']) {
      await expect(page.getByRole('heading', { name: missing, exact: true })).toHaveCount(0);
    }
    // The calendar date alone, with no invented time.
    await expect(fact(page, 'Date and time')).toHaveText(/^Sat 12 Dec( 2026)?$/);
    for (const label of ['Theme', 'Planned for', 'Refunds']) {
      await expect(page.locator(`[data-fact="${label}"]`)).toHaveCount(0);
    }
    await noLeaks(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('banner, event photo, venue location and the invite-only and free cases come from the event', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const api = freshApi({
      event: ok({
        ...EVENT,
        banner_image: 'http://127.0.0.1:8000/media/sample-banner.png',
        image_url: 'http://127.0.0.1:8000/media/sample-photo.png',
        location: { id: 8, name: 'Sample Hall', address: 'Rosebank, Johannesburg' },
        venue: 'Sample Hall',
        is_age_restricted: true,
        is_seated: true,
        access_type: 'private',
        base_price: '0.00',
      }),
    });
    await openEvent(page, api);

    const poster = page.locator('header[data-poster]');
    await expect(poster).toHaveAttribute('data-poster', 'banner');
    await expect(poster.locator('img')).toHaveAttribute('src', 'http://127.0.0.1:8000/media/sample-banner.png');
    await expect(poster).toContainText('Sample Hall, Rosebank, Johannesburg');
    await expect(page.getByRole('img', { name: /the organizer's event photo/ })).toHaveAttribute('src', 'http://127.0.0.1:8000/media/sample-photo.png');

    await expect(fact(page, 'Age')).toHaveText('Age restricted');
    await expect(fact(page, 'Seating')).toHaveText('Seated');
    await expect(fact(page, 'Entry')).toHaveText('By invitation');
    await expect(fact(page, 'Refunds')).toHaveText('No payment is taken');

    const venueCard = page.getByRole('heading', { name: 'Venue', exact: true }).locator('..');
    await expect(venueCard).toContainText('Sample Hall');
    await expect(venueCard).toContainText('Rosebank, Johannesburg');

    const card = ticketCard(page);
    await expect(card).toContainText('Free');
    await expect(card).toContainText('This event is by invitation');
    await expect(card.getByRole('button', { name: /Reserve/ })).toHaveCount(0);
    await noLeaks(page);
  });

  test('a banner that fails to load falls back to the plain poster', async ({ page }) => {
    const api = freshApi({ event: ok({ ...EVENT, banner_image: 'http://127.0.0.1:8000/media/missing.png' }) });
    await openEvent(page, api, EVENT.id, () => page.route(
      '**/media/missing.png', (route) => route.fulfill({ status: 404, body: '' }),
    ));
    await expect(page.locator('header[data-poster]')).toHaveAttribute('data-poster', 'plain');
    await expect(page.locator('main img')).toHaveCount(0);
  });
});
