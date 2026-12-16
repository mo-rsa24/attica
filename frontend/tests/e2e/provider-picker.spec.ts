import { test, expect, type Page } from '@playwright/test';

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = `${encode({ alg: 'HS256' })}.${encode({ user_id: 1, exp: Math.floor(Date.now() / 1000) + 3600 })}.signature`;
const providers = Array.from({ length: 25 }, (_, index) => ({
  resource_id: index + 1, resource_type: 'venue', venue_id: index + 101,
  name: index === 24 ? 'Zebra Hall' : `Hall ${String(index + 1).padStart(2, '0')}`,
  handle: `hall${index + 1}`, city: 'Sandton', photo_url: null, price: '1000', rating: null,
  review_count: 0, capacity: 200, about: 'A welcoming venue.', address: '1 Main Road, Sandton, Gauteng',
  requires_deposit: false, availability: index % 2 ? 'booked' : 'free', photos: [],
}));

async function openPicker(page: Page, width = 1600) {
  await page.setViewportSize({ width, height: 1000 });
  await page.addInitScript((value) => {
    localStorage.setItem('tokens', JSON.stringify({ access: value, refresh: value }));
    localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
  }, token);
  let draft = { id: 7, status: 'draft', assets: [], data: { steps: {
    step1: { name: 'Picker evening', guest_count: 80, start_date: '2027-02-20T16:00:00Z', start_time: '18:00', end_date: '2027-02-20T20:00:00Z', end_time: '22:00', region: 'Gauteng' },
    step5: { base_price: 0, max_tickets_per_buyer: 10, refund_policy: 'full' },
  } } };
  const requests: object[] = [];
  const calls: string[] = [];
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const sent = route.request();
    const url = new URL(sent.url());
    calls.push(`${sent.method()} ${url.pathname}${url.search}`);
    let body: unknown = [];
    let status = 200;
    if (url.pathname === '/api/accounts/me/') body = { id: 1, username: 'organizer', roles: ['EVENT_ORGANIZER'] };
    if (url.pathname === '/api/events/event-drafts/') body = [draft];
    if (url.pathname === '/api/events/event-drafts/7/') {
      if (sent.method() === 'PATCH') draft = { ...draft, ...sent.postDataJSON() };
      body = draft;
    }
    if (url.pathname === '/api/scheduling/resources/') {
      const rows = providers.map((item) => ({ ...item, id: item.resource_id, display_name: item.name, listed_price: item.price,
        venue_details: { id: item.venue_id, address: item.address, capacity: item.capacity } }));
      body = url.searchParams.get('resource_type') !== 'venue' ? [] : url.searchParams.has('page')
        ? { results: rows.slice(20), next: null } : { results: rows.slice(0, 20), next: '/api/scheduling/resources/?resource_type=venue&page=2' };
    }
    if (url.pathname === '/api/scheduling/directory/') {
      let rows = providers.filter((item) => item.resource_type === url.searchParams.get('resource_type'));
      const q = (url.searchParams.get('q') || '').toLowerCase();
      rows = rows.filter((item) => `${item.name} @${item.handle} ${item.city}`.toLowerCase().includes(q));
      if (url.searchParams.get('free') === 'true') rows = rows.filter((item) => item.availability === 'free');
      const offset = Number(url.searchParams.get('offset'));
      body = { count: rows.length, cities: ['Sandton'], results: rows.slice(offset, offset + 20), off_platform: [] };
    }
    if (/\/directory\/\d+\/$/.test(url.pathname)) body = providers.find((item) => url.pathname.endsWith(`/${item.resource_id}/`));
    if (url.pathname === '/api/scheduling/requests/') body = requests;
    if (url.pathname === '/api/scheduling/requests/create/') {
      const payload = sent.postDataJSON();
      const provider = providers.find((item) => item.resource_id === payload.resource_id)!;
      body = { id: 1, resource: provider.resource_id, resource_type: 'venue', resource_display_name: provider.name,
        event_draft: 7, status: 'pending', requested_start_at: payload.start_at, requested_end_at: payload.end_at };
      requests.push(body as object);
      status = 201;
    }
    await route.fulfill({ status, json: body });
  });
  await page.goto('/events/new?draft=7&section=where');
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await expect(panel.getByRole('tab', { name: 'Venue', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByText('Showing 20 of 25')).toBeVisible();
  return { panel, calls };
}

test('search finds a provider by name beyond the first resources page', async ({ page }) => {
  const { panel, calls } = await openPicker(page);
  await panel.getByLabel('Search by name, @handle or city').fill('Zebra Hall');
  await expect(panel.getByText('Showing 1 of 1')).toBeVisible();
  await expect(panel.locator('[data-provider="Zebra Hall"]')).toBeVisible();
  expect(calls.some((call) => call.includes('resource_type=venue&page=2'))).toBe(true);
});

test('Free narrows the list and offset paging loads twenty more', async ({ page }) => {
  const { panel, calls } = await openPicker(page);
  await panel.getByRole('button', { name: 'Show 20 more' }).click();
  await expect(panel.getByText('Showing 25 of 25')).toBeVisible();
  await panel.getByRole('checkbox', { name: /^Free on/ }).check();
  await expect(panel.getByText('Showing 13 of 13')).toBeVisible();
  await expect(panel.getByText('Booked that night', { exact: true })).toHaveCount(0);
  expect(calls.some((call) => call.includes('start_at=') && call.includes('end_at=') && call.includes('free=true'))).toBe(true);
});

test('opening a profile widens details and the toggle restores the calendar and focus', async ({ page }) => {
  const { panel } = await openPicker(page);
  const before = (await panel.boundingBox())!.width;
  const trigger = panel.locator('[data-provider="Hall 01"]').getByRole('button', { name: 'Hall 01', exact: true });
  await trigger.click();
  await expect(panel.getByRole('region', { name: 'Provider profile' })).toBeFocused();
  expect((await panel.boundingBox())!.width).toBeGreaterThan(before);
  const calendar = page.getByRole('main', { name: 'Week calendar' });
  await expect(calendar.locator('[data-slot$="-18"]:visible')).toHaveCount(1);
  await panel.getByRole('button', { name: 'Show the calendar' }).click();
  await expect(panel.getByRole('region', { name: 'Provider profile' })).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect((await panel.boundingBox())!.width).toBe(before);
  await expect(calendar.locator('[data-slot$="-18"]:visible')).toHaveCount(7);
});

test('a booked provider can be requested and remains under Your requests through filtering', async ({ page }) => {
  const { panel } = await openPicker(page);
  const row = panel.locator('[data-provider="Hall 02"]');
  await expect(row).toContainText('Booked that night');
  await row.getByRole('button', { name: 'Request, Hall 02' }).click();
  const own = panel.getByRole('region', { name: 'Your requests' });
  await expect(own.getByRole('button', { name: 'Withdraw, Hall 02' })).toBeVisible();
  await panel.getByLabel('Search by name, @handle or city').fill('Zebra');
  await panel.getByRole('checkbox', { name: /^Free on/ }).check();
  await expect(panel.getByText('Showing 1 of 1')).toBeVisible();
  await expect(own.locator('[data-provider="Hall 02"]')).toContainText('Waiting for reply');
  await expect(panel.getByLabel('Address', { exact: true })).toHaveValue(/Hall 02.*1 Main Road/);
});

test('the narrow profile overlays details and returns focus with Back', async ({ page }) => {
  const { panel } = await openPicker(page, 1000);
  await expect(panel.getByRole('button', { name: 'Widen details' })).toBeHidden();
  const trigger = panel.locator('[data-provider="Hall 01"]').getByRole('button', { name: 'Hall 01', exact: true });
  await trigger.click();
  await expect(panel.getByRole('region', { name: 'Provider profile' })).toBeFocused();
  await panel.getByRole('button', { name: 'Back to providers' }).click();
  await expect(trigger).toBeFocused();
});
