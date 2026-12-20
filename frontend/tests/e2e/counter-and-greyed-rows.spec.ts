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

async function openPicker(page: Page, equal = false, width = 1600) {
  await page.setViewportSize({ width, height: 1000 });
  await page.addInitScript((value) => {
    localStorage.setItem('tokens', JSON.stringify({ access: value, refresh: value }));
    localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
  }, token);
  let draft = { id: 7, status: 'draft', assets: [], data: { steps: {
    step1: { name: 'Picker evening', guest_count: 80, start_date: '2027-02-20T16:00:00Z', start_time: '18:00', end_date: '2027-02-20T20:00:00Z', end_time: '22:00', region: 'Gauteng' },
    step5: { base_price: 0, max_tickets_per_buyer: 10, refund_policy: 'full' },
  } } };
  const requests: object[] = [{ id: 31, resource: 1, resource_type: 'venue', resource_display_name: 'Hall 01',
 event_draft: 7, status: 'counter_proposed', requested_start_at: '2027-02-20T16:00:00Z', requested_end_at: '2027-02-20T20:00:00Z',
 counter_start_at: equal ? '2027-02-20T16:00:00Z' : '2027-02-20T17:00:00Z',
 counter_end_at: equal ? '2027-02-20T20:00:00Z' : '2027-02-20T21:00:00Z' }];
 const accepted: object[] = [];
  const calls: string[] = [];
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const sent = route.request();
    const url = new URL(sent.url());
    if (url.pathname.endsWith('/accept-counter/')) accepted.push(sent.postDataJSON());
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
  return { panel, accepted };
}


for (const move of [false, true]) {
  test(`different window asks: move=${move}`, async ({ page }) => {
    const { panel, accepted } = await openPicker(page);
    await panel.locator('[data-provider="Hall 01"]').first().getByRole('button', { name: /^Accept/ }).click();
    await expect(panel.getByText('The provider offered a different time. Move your event to it?')).toBeVisible();
    expect(accepted).toEqual([]);
    await panel.getByRole('button', { name: move ? 'Move the event' : "Keep the event's time", exact: true }).click();
    await expect.poll(() => accepted).toEqual([{ move_event_time: move }]);
  });
}
test('equal window accepts without a question', async ({ page }) => {
  const { panel, accepted } = await openPicker(page, true);
  await panel.locator('[data-provider="Hall 01"]').first().getByRole('button', { name: /^Accept/ }).click();
  await expect.poll(() => accepted).toEqual([{}]);
  await expect(panel.getByRole('dialog', { name: 'Counter-offer time' })).toHaveCount(0);
});
