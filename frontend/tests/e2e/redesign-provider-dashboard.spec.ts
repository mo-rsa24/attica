import { test, expect, type Page } from '@playwright/test';

// Synthetic only. Run with an independent fixture config: no globalSetup or webServer.
// Every /api request is intercepted; this spec must never log into a real account.
const future = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
const requestRow = (id: number, status = 'pending') => ({ id, status, event_title: `Fixture request ${id}`, organizer_username: 'fixture-organizer', requested_start_at: future(2), requested_end_at: future(3), expires_at: future(1), attendee_count: 1 });

type Options = { role?: string; profileError?: boolean; emptyProfile?: boolean; requestsError?: boolean; emptyListing?: boolean; calendarError?: boolean };
async function fixture(page: Page, options: Options = {}) {
  await page.routeWebSocket('**', socket => socket.close());
  const role = options.role || 'ARTIST';
  const calls: { path: string; query: URLSearchParams; body: any }[] = [];
  let profileError = !!options.profileError;
  let requestsError = !!options.requestsError;
  let calendarError = !!options.calendarError;
  const requests = [requestRow(11), requestRow(12, 'declined'), { ...requestRow(13), expires_at: future(-1) }];
  await page.addInitScript(({ role }) => {
    const access = `${btoa('{}')}.${btoa(JSON.stringify({ exp: 4102444800, user_id: 901 }))}.fixture`;
    localStorage.setItem('tokens', JSON.stringify({ access, refresh: 'fixture' }));
    localStorage.setItem('currentRole', role);
  }, { role });
  await page.route(url => url.pathname.startsWith('/api/'), async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const body = req.method() === 'POST' ? req.postDataJSON() : null;
    calls.push({ path, query: url.searchParams, body });
    let data: any = [];
    let status = 200;
    if (path === '/api/accounts/me/') data = { id: 901, username: 'fixture-provider', roles: [role] };
    else if (path === '/api/scheduling/resources/') {
      status = profileError ? 500 : 200;
      data = options.emptyProfile ? [] : [{ id: 81, display_name: 'Fixture resource' }];
    } else if (path === '/api/scheduling/requests/') { status = requestsError ? 500 : 200; data = requests; }
    else if (/\/requests\/11\/(approve|decline|counter)\/$/.test(path)) {
      requests[0].status = path.includes('decline') ? 'declined' : path.includes('counter') ? 'counter_proposed' : 'approved';
      data = requests[0];
    } else if (path === '/api/scheduling/bookings/') data = [
      { id: 21, status: 'confirmed', event_name: 'Fixture active', start_at: future(2), end_at: future(3), agreed_price: '0.00' },
      { id: 22, status: 'cancelled', event_name: 'Fixture cancelled', start_at: future(2), end_at: future(3) },
      { id: 23, status: 'hold', event_name: 'Fixture expired hold', start_at: future(2), end_at: future(3), hold_expires_at: future(-1) },
    ];
    else if (path === '/api/scheduling/calendar/') {
      status = calendarError ? 500 : 200;
      data = { results: [{ id: 12, type: 'request', title: 'Fixture calendar request', status: 'declined', start_at: future(2), end_at: future(3) }, { id: 12, type: 'booking', title: 'Fixture calendar booking', status: 'confirmed', start_at: future(2), end_at: future(3) }] };
    } else if (path === '/api/chat/bookings/') data = options.emptyListing ? [] : [{ id: 31, event_name: 'Fixture artist booking', status: 'successful', bid_amount: '250', chatroom_id: 71 }, { id: 32, event_name: 'Fixture rejected booking', status: 'rejected', bid_amount: '0' }];
    else if (path === '/api/locations/locations/') data = options.emptyListing ? [] : [{ id: 41, name: 'Fixture venue', address: 'Fixture address', capacity: 0, price: '0' }];
    else if (path === '/api/vendors/by-username/fixture-provider/') data = { services: options.emptyListing ? [] : [{ id: 51, name: 'Fixture offering', category_name: 'Fixture category', price: '125', rating: 0 }] };
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  });
  await page.goto('/provider-dashboard');
  return { calls, recover: () => { profileError = false; requestsError = false; calendarError = false; } };
}

for (const width of [1280, 390]) {
  test.describe(`Provider work at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });
    test('decline payload, inactive rows, calendar parameters and keyboard tabs', async ({ page }) => {
      const { calls } = await fixture(page);
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { name: 'Artist work' })).toBeVisible();
      await expect(main.getByRole('tab', { name: 'Requests (1)', exact: true })).toBeVisible();
      const pending = main.getByRole('article').filter({ hasText: 'Fixture request 11' });
      await expect(pending.getByText('1 guest', { exact: true })).toBeVisible();
      await expect(pending.getByRole('link', { name: 'View full details' })).toHaveAttribute('href', '/booking-request/11');
      await expect(main.getByRole('article').filter({ hasText: 'Fixture request 13' }).getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);
      await pending.getByRole('button', { name: 'Decline', exact: true }).click();
      await pending.getByLabel('Reason for the organizer (optional)').fill('Fixture reason');
      await pending.getByRole('button', { name: 'Confirm decline' }).click();
      await expect(main.getByRole('tab', { name: 'Requests (0)', exact: true })).toBeVisible();
      expect(calls.find((c) => c.path.endsWith('/decline/'))?.body).toEqual({ provider_message: 'Fixture reason' });
      await main.getByRole('tab', { name: 'Bookings (1)', exact: true }).click();
      await expect(main.getByRole('heading', { name: 'Past and inactive bookings' })).toBeVisible();
      await expect(main.getByText('Agreed ZAR 0', { exact: true })).toBeVisible();
      await main.getByRole('tab', { name: 'Bookings (1)', exact: true }).press('ArrowRight');
      await expect(main.getByRole('tab', { name: 'Calendar', exact: true })).toBeFocused();
      await expect(main.getByRole('link', { name: 'Fixture calendar request' })).toBeVisible();
      const query = calls.find((c) => c.path === '/api/scheduling/calendar/')!.query;
      expect(query.get('scope')).toBe('resource');
      expect(query.get('resource_id')).toBe('81');
      expect(query.has('start_date')).toBe(false);
      expect(query.has('end_date')).toBe(false);
      expect(new Date(query.get('end_at')!).getTime()).toBeGreaterThan(new Date(query.get('start_at')!).getTime());
      await expect(main.getByText('Declined', { exact: true })).toBeVisible();
      expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    });

    for (const action of ['approve', 'counter']) test(`${action} preserves the existing API action`, async ({ page }) => {
      const { calls } = await fixture(page);
      const card = page.getByRole('article').filter({ hasText: 'Fixture request 11' });
      if (action === 'approve') await card.getByRole('button', { name: 'Accept', exact: true }).click();
      else {
        await card.getByRole('button', { name: 'Propose different terms' }).click();
        await card.getByLabel('Proposed start').fill('2099-01-02T10:00');
        await card.getByLabel('Proposed end').fill('2099-01-02T09:00');
        await card.getByRole('button', { name: 'Send new terms' }).click();
        await expect(card.getByRole('alert')).toContainText('end must be after');
        expect(calls.some((c) => c.path.endsWith('/counter/'))).toBe(false);
        await card.getByLabel('Proposed end').fill('2099-01-02T12:00');
        await card.getByLabel('Rate (ZAR, optional)').fill('0');
        await card.getByLabel('Message (optional)').fill('Fixture counter');
        await card.getByRole('button', { name: 'Send new terms' }).click();
      }
      await expect(page.getByRole('tab', { name: 'Requests (0)', exact: true })).toBeVisible();
      const body = calls.find((c) => c.path.endsWith(`/${action}/`))!.body;
      if (action === 'approve') expect(body).toEqual({ provider_message: '' });
      else { expect(body.counter_rate).toBe(0); expect(body.counter_message).toBe('Fixture counter'); expect(Date.parse(body.counter_end_at)).toBeGreaterThan(Date.parse(body.counter_start_at)); }
    });

    test('errors remain distinct from setup and recover independently', async ({ page }) => {
      const state = await fixture(page, { profileError: true, requestsError: true, calendarError: true });
      await expect(page.getByText('Your marketplace profile is not set up yet.')).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(2);
      state.recover();
      await page.getByRole('alert').filter({ hasText: 'marketplace profile' }).getByRole('button', { name: 'Try again' }).click();
      await page.getByRole('alert').filter({ hasText: 'your requests' }).getByRole('button', { name: 'Try again' }).click();
      await expect(page.getByRole('tab', { name: 'Requests (1)', exact: true })).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });

    test('calendar errors offer retry without claiming an empty calendar', async ({ page }) => {
      const state = await fixture(page, { calendarError: true });
      await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('Could not load your calendar');
      await expect(page.getByText('No calendar events in the next 30 days.')).toHaveCount(0);
      state.recover();
      await page.getByRole('alert').getByRole('button', { name: 'Try again' }).click();
      await expect(page.getByRole('link', { name: 'Fixture calendar booking' })).toBeVisible();
    });

    test('a rejected action keeps the request and its reply available', async ({ page }) => {
      await fixture(page);
      await page.route('**/api/scheduling/requests/11/decline/', route => route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ detail: 'Fixture conflict. Refresh and try again.' }) }));
      const card = page.getByRole('article').filter({ hasText: 'Fixture request 11' });
      await card.getByRole('button', { name: 'Decline', exact: true }).click();
      await card.getByLabel('Reason for the organizer (optional)').fill('Keep this reply');
      await card.getByRole('button', { name: 'Confirm decline' }).click();
      await expect(card.getByRole('alert')).toContainText('Fixture conflict');
      await expect(card.getByLabel('Reason for the organizer (optional)')).toHaveValue('Keep this reply');
      await expect(card.getByRole('button', { name: 'Confirm decline' })).toBeEnabled();
      await expect(page.getByRole('tab', { name: 'Requests (1)', exact: true })).toBeVisible();
    });

    test('loading does not announce an empty request list', async ({ page }) => {
      await fixture(page);
      let release!: () => void;
      const wait = new Promise<void>(resolve => { release = resolve; });
      await page.route('**/api/scheduling/requests/?role=provider', async route => {
        await wait;
        await route.fulfill({ contentType: 'application/json', body: '[]' });
      });
      await page.reload();
      await expect(page.getByRole('status').filter({ hasText: 'Loading your requests' })).toBeVisible();
      await expect(page.getByText('No booking requests awaiting your reply.')).toHaveCount(0);
      release();
      await expect(page.getByText('No booking requests awaiting your reply.')).toBeVisible();
    });

    for (const [role, tab, create, target, listing, detail] of [
      ['ARTIST', 'My bookings', 'Create tour guide', '/create/artist', 'Fixture artist booking', '/dm/71'],
      ['SERVICE_PROVIDER', 'My offerings', 'Create offering', '/create/service', 'Fixture offering', '/services/51'],
      ['VENUE_MANAGER', 'My venues', 'Provide new venue', '/create/venue', 'Fixture venue', '/locations/41'],
    ]) {
      test(`${role} listings and existing routes`, async ({ page }) => {
        await fixture(page, { role });
        await page.getByRole('tab', { name: tab, exact: true }).click();
        const card = page.getByRole('article').filter({ hasText: listing });
        await expect(card).toBeVisible();
        await expect(card.getByRole('link')).toHaveAttribute('href', detail);
        await expect(page.getByRole('main').getByRole('link', { name: create, exact: true })).toHaveAttribute('href', target);
        if (role === 'ARTIST') { await expect(page.getByText('Chat unavailable', { exact: true })).toBeVisible(); await expect(page.getByText('successful', { exact: true })).toBeVisible(); await expect(page.getByText('rejected', { exact: true })).toBeVisible(); }
        expect(await page.getByRole('main').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      });
      test(`${role} empty listing and setup actions`, async ({ page }) => {
        await fixture(page, { role, emptyListing: true, emptyProfile: true });
        await expect(page.getByText('Your marketplace profile is not set up yet.')).toBeVisible();
        await page.getByRole('tab', { name: tab, exact: true }).click();
        await expect(page.getByRole('main').getByRole('link', { name: create, exact: true })).toHaveAttribute('href', target);
        await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
        await expect(page.getByText('Set up your availability to use your resource calendar.')).toBeVisible();
      });
    }
  });
}
