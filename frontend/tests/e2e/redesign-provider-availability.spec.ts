import { test, expect, type Page } from '@playwright/test';
import { shot } from './twoLogins';

/*
 * Availability at /provider-availability, against an in-memory synthetic scheduling API
 * served through page.route. No backend or database is touched. The fake records carry
 * only fields the Django serializers return (backend/main/scheduling/serializers.py), and
 * every write the page sends is kept so its body can be checked against that contract.
 */

type Rec = Record<string, unknown> & { id: number };
type Sent = { method: string; path: string; body: Record<string, unknown> | null };
type Store = {
  user: { id: number; username: string; roles: string[] };
  resources: Rec[];
  policies: Rec[];
  rules: Rec[];
  exceptions: Rec[];
  failLoad: boolean;
  failDelete: Set<string>;
  sent: Sent[];
  nextId: number;
};

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const FAKE_TOKEN = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ user_id: 41, exp: Math.floor(Date.now() / 1000) + 3600 })}.signature`;

const ZONE = 'Africa/Johannesburg';
const todayIn = (zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());

function emptyStore(): Store {
  return {
    user: { id: 41, username: 'synthetic-artist', roles: ['ARTIST'] },
    resources: [], policies: [], rules: [], exceptions: [],
    failLoad: false, failDelete: new Set(), sent: [], nextId: 900,
  };
}

const resource = (over: Partial<Rec> = {}): Rec => ({
  id: 301, owner: 41, resource_type: 'artist', display_name: 'Synthetic Sound', timezone: ZONE,
  city: 'Testville', country: 'South Africa', is_active: true, venue: null, artist: null, vendor: null,
  average_rating: null, review_count: 0, booking_mode: null, venue_details: null, listed_price: null,
  requires_deposit: false, photo_url: null, created_at: '2026-11-01T08:00:00Z', updated_at: '2026-11-01T08:00:00Z',
  ...over,
});

const rule = (over: Partial<Rec>): Rec => ({
  id: 401, resource: 301, name: 'Friday', is_active: true, timezone: ZONE, frequency: 'weekly', weekdays: [4],
  effective_start_date: '2026-11-01', effective_end_date: null, local_start_time: '18:00:00', local_end_time: '23:00:00',
  capacity: 1, version: 1, created_at: '2026-11-01T08:00:00Z', updated_at: '2026-11-01T08:00:00Z',
  ...over,
});

const collections = { resources: 'resources', 'resource-policies': 'policies', 'availability-rules': 'rules', 'availability-exceptions': 'exceptions' } as const;

async function open(page: Page, store: Store) {
  await page.addInitScript((token) => {
    localStorage.setItem('tokens', JSON.stringify({ access: token, refresh: token }));
    localStorage.setItem('currentRole', 'ARTIST');
  }, FAKE_TOKEN);
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const body = req.postData() ? JSON.parse(req.postData()!) : null;
    if (method !== 'GET') store.sent.push({ method, path: url.pathname, body });
    let status = 200;
    let answer: unknown = [];
    const match = url.pathname.match(/^\/api\/scheduling\/(resources|resource-policies|availability-rules|availability-exceptions)\/(?:(\d+)\/)?$/);
    if (url.pathname === '/api/accounts/me/') answer = store.user;
    else if (match) {
      const list = store[collections[match[1] as keyof typeof collections]] as Rec[];
      const id = match[2] ? Number(match[2]) : null;
      if (method === 'GET' && store.failLoad) { status = 500; answer = { detail: 'Server error' }; }
      else if (method === 'GET' && id === null) {
        const owner = url.searchParams.get('owner_id');
        answer = owner ? list.filter((item) => String(item.owner) === owner) : list;
      } else if (method === 'POST') {
        const created = { ...body, id: store.nextId++ } as Rec;
        if (match[1] === 'resources') Object.assign(created, { owner: store.user.id, is_active: true });
        list.push(created);
        status = 201; answer = created;
      } else if (method === 'PATCH' && id !== null) {
        const found = list.find((item) => item.id === id);
        if (found) { Object.assign(found, body); answer = found; } else { status = 404; answer = { detail: 'Not found.' }; }
      } else if (method === 'DELETE' && id !== null) {
        if (store.failDelete.has(`${match[1]}/${id}`)) { status = 500; answer = { detail: 'Server error' }; }
        else { const at = list.findIndex((item) => item.id === id); if (at >= 0) list.splice(at, 1); status = 204; }
      }
    }
    try {
      await route.fulfill({ status, contentType: 'application/json', body: status === 204 ? '' : JSON.stringify(answer) });
    } catch {
      // React's development double-mount aborts its first fetches; those need no answer.
    }
  });
  await page.goto('/provider-availability');
}

const chip = (page: Page) => page.locator('[data-readiness]');
const region = (page: Page, name: string) => page.getByRole('region', { name });
const header = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(name) });
const writes = (store: Store, method: string, part: string) => store.sent.filter((s) => s.method === method && s.path.includes(part));

test.use({ timezoneId: 'UTC' });

test('1280: a new provider creates a profile, adds a weekly window and becomes findable, with the real field names', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const store = emptyStore();
  await open(page, store);

  await expect(page.getByRole('heading', { name: 'Availability', level: 1 })).toBeVisible();
  await expect(chip(page)).toHaveText('Not bookable yet');
  await expect(page.getByText('Add a display name and at least one weekly window so organizers can find you.')).toBeVisible();
  await expect(header(page, 'Your profile')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: 'Save and go to my work' })).toBeDisabled();
  // One page: all four parts are present at once, with no step wizard.
  for (const name of ['Your profile', 'How you take bookings', 'Weekly availability', 'Blackout dates']) {
    await expect(region(page, name)).toBeVisible();
  }

  // Weekly windows need a profile first.
  await header(page, 'Weekly availability').click();
  await expect(region(page, 'Weekly availability')).toContainText('Create your profile first.');

  await header(page, 'Your profile').click();
  const profile = region(page, 'Your profile');
  await profile.getByLabel('Display name').fill('Synthetic Beats');
  await profile.getByLabel('City').fill('Testville');
  await profile.getByRole('button', { name: 'Create profile' }).click();
  await expect(profile).toContainText('Profile created.');
  expect(writes(store, 'POST', '/resources/')[0].body).toEqual({
    display_name: 'Synthetic Beats', city: 'Testville', country: 'South Africa', timezone: ZONE, resource_type: 'artist',
  });
  await expect(chip(page)).toHaveText('Not bookable yet');
  await expect(page.getByText('Add at least one weekly window so organizers can find you.')).toBeVisible();

  // The week section opens; a backwards window and an overlap are refused without a request.
  const week = region(page, 'Weekly availability');
  await expect(header(page, 'Weekly availability')).toHaveAttribute('aria-expanded', 'true');
  await week.getByLabel('Day').selectOption({ label: 'Friday' });
  await week.getByLabel('From', { exact: true }).fill('20:00');
  await week.getByLabel('To', { exact: true }).fill('18:00');
  await week.getByRole('button', { name: 'Add window' }).click();
  await expect(week.getByRole('alert')).toContainText('The window must end after it starts.');
  expect(writes(store, 'POST', '/availability-rules/')).toHaveLength(0);

  await week.getByLabel('From', { exact: true }).fill('18:00');
  await week.getByLabel('To', { exact: true }).fill('23:00');
  await week.getByRole('button', { name: 'Add window' }).click();
  await expect(week.locator('[data-day="Fri"]')).toContainText('18:00 to 23:00');
  const [sentRule] = writes(store, 'POST', '/availability-rules/');
  expect(sentRule.body).toEqual({
    resource: 900, name: 'Friday 18:00 to 23:00', is_active: true, timezone: ZONE, frequency: 'weekly',
    weekdays: [4], effective_start_date: todayIn(ZONE), local_start_time: '18:00', local_end_time: '23:00',
  });
  await expect(chip(page)).toHaveText('Organizers can find you');
  await expect(header(page, 'Weekly availability')).toContainText('1 weekly window');

  await week.getByLabel('From', { exact: true }).fill('22:00');
  await week.getByLabel('To', { exact: true }).fill('23:30');
  await week.getByRole('button', { name: 'Add window' }).click();
  await expect(week.getByRole('alert')).toContainText('This overlaps your 18:00 to 23:00 window on Friday.');
  expect(writes(store, 'POST', '/availability-rules/')).toHaveLength(1);

  // Blackout: whole days in the profile's zone, lower-case type.
  await header(page, 'Blackout dates').click();
  const black = region(page, 'Blackout dates');
  await expect(black).toContainText('No blackout dates.');
  await black.getByLabel('From', { exact: true }).fill('2026-12-26');
  await black.getByLabel('To', { exact: true }).fill('2026-12-24');
  await black.getByRole('button', { name: 'Add blackout' }).click();
  await expect(black.getByRole('alert')).toContainText('The end date must be on or after the start date.');
  await black.getByLabel('From', { exact: true }).fill('2026-12-24');
  await black.getByLabel('To', { exact: true }).fill('2026-12-26');
  await black.getByLabel('Reason (optional)').fill('Synthetic break');
  await black.getByRole('button', { name: 'Add blackout' }).click();
  await expect(black.locator('[data-blackout]')).toContainText('24 Dec 2026 to 26 Dec 2026');
  expect(writes(store, 'POST', '/availability-exceptions/')[0].body).toEqual({
    resource: 900, exception_type: 'blackout', start_at: '2026-12-23T22:00:00.000Z', end_at: '2026-12-26T22:00:00.000Z', reason: 'Synthetic break',
  });

  // Booking rules: a new policy is created only with what the provider changed.
  await header(page, 'How you take bookings').click();
  const rules = region(page, 'How you take bookings');
  await rules.getByLabel('Minimum notice (hours)').fill('48');
  await shot(page, 'availability-desktop');
  await page.getByRole('button', { name: 'Save and go to my work' }).click();
  await expect(page).toHaveURL(/\/provider-dashboard$/);
  expect(writes(store, 'POST', '/resource-policies/')[0].body).toEqual({
    resource: 900, booking_mode: 'approval_required', min_notice_hours: 48, max_horizon_days: 365,
    cancellation_window_hours: 24, allow_reschedule: true, require_message_for_request: false,
  });
  expect(writes(store, 'PATCH', '/resources/')).toHaveLength(0);
});

test('390: a set-up provider sees saved data, a failed delete keeps the window, and the page fits the phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const store = emptyStore();
  store.resources.push(resource());
  store.policies.push({ id: 501, resource: 301, booking_mode: 'instant', min_notice_hours: 12, max_horizon_days: 90, buffer_before_minutes: 15, buffer_after_minutes: 0, cancellation_window_hours: 72, default_capacity: 1, allow_reschedule: false, require_message_for_request: true, requires_deposit: false, deposit_type: 'fixed_amount', deposit_value: null, checkout_hold_minutes: 30, publish_requires_mock_deposit: false, version: 3 });
  store.rules.push(rule({ id: 401 }), rule({ id: 402, weekdays: [5], local_start_time: '14:00:00', local_end_time: '20:00:00' }));
  // Another owner's records under another resource never show.
  store.rules.push(rule({ id: 499, resource: 777, weekdays: [0] }));
  store.exceptions.push({ id: 601, resource: 301, exception_type: 'blackout', start_at: '2026-12-30T22:00:00Z', end_at: '2026-12-31T22:00:00Z', reason: '', is_available_override: false, capacity_override: null });
  store.failDelete.add('availability-rules/401');
  await open(page, store);

  await expect(chip(page)).toHaveText('Organizers can find you');
  await expect(header(page, 'Your profile')).toContainText('Synthetic Sound, Testville');
  await expect(header(page, 'How you take bookings')).toContainText("Instant, 12 hours' notice");
  await expect(header(page, 'Blackout dates')).toContainText('1 blocked');
  const week = region(page, 'Weekly availability');
  await expect(week.locator('[data-rule]')).toHaveCount(2);
  await expect(week.locator('[data-day="Mon"]')).toContainText('Not open');

  // A failed delete says so and keeps the window.
  await week.getByRole('button', { name: 'Remove Friday 18:00 to 23:00' }).click();
  await expect(week.getByRole('alert')).toContainText('Friday 18:00 to 23:00 was not removed.');
  await expect(week.locator('[data-rule="401"]')).toBeVisible();

  // A working delete removes it; the remaining window keeps the provider findable.
  await week.getByRole('button', { name: 'Remove Saturday 14:00 to 20:00' }).click();
  await expect(week.locator('[data-rule="402"]')).toHaveCount(0);
  await expect(chip(page)).toHaveText('Organizers can find you');

  // Editing the policy PATCHes only the shown fields; buffers and deposit stay untouched.
  await header(page, 'How you take bookings').click();
  const policy = region(page, 'How you take bookings');
  await expect(policy.getByLabel('Require a message with each request')).toBeChecked();
  await policy.getByLabel('Cancellation window (hours)').fill('');
  await policy.getByRole('button', { name: 'Save booking rules' }).click();
  await expect(policy.getByText('Enter whole hours, 0 or more.')).toBeVisible();
  expect(writes(store, 'PATCH', '/resource-policies/')).toHaveLength(0);
  await policy.getByLabel('Cancellation window (hours)').fill('48');
  await policy.getByRole('button', { name: 'Save booking rules' }).click();
  await expect(policy).toContainText('Booking rules saved.');
  expect(writes(store, 'PATCH', '/resource-policies/501/')[0].body).toEqual({
    booking_mode: 'instant', min_notice_hours: 12, max_horizon_days: 90, cancellation_window_hours: 48,
    allow_reschedule: false, require_message_for_request: true,
  });

  // Blackout removal failure is shown too.
  store.failDelete.add('availability-exceptions/601');
  await header(page, 'Blackout dates').click();
  const black = region(page, 'Blackout dates');
  await expect(black).toContainText('31 Dec 2026');
  await black.getByRole('button', { name: 'Remove blackout 31 Dec 2026' }).click();
  await expect(black.getByRole('alert')).toContainText('was not removed');
  await expect(black.locator('[data-blackout="601"]')).toBeVisible();

  expect(await page.locator('main').evaluate((main) => main.scrollWidth <= main.clientWidth)).toBe(true);
  const box = await region(page, 'Weekly availability').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await shot(page, 'availability-phone');
});

test('only a current, active window counts, and a load failure is an error, never "not set up"', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const store = emptyStore();
  store.resources.push(resource());
  store.rules.push(rule({ id: 410, is_active: false }), rule({ id: 411, effective_end_date: '2026-01-31' }));
  store.failLoad = true;
  await open(page, store);

  const failure = page.getByRole('alert').filter({ hasText: 'Your availability could not be loaded.' });
  await expect(failure).toBeVisible();
  await expect(chip(page)).toHaveCount(0);
  await expect(page.getByText('Create your profile first.')).toHaveCount(0);

  store.failLoad = false;
  await failure.getByRole('button', { name: 'Try again' }).click();
  await expect(chip(page)).toHaveText('Not bookable yet');
  await expect(page.getByText('Add at least one weekly window so organizers can find you.')).toBeVisible();
  const week = region(page, 'Weekly availability');
  await expect(week.locator('[data-rule="410"]')).toContainText('paused');
  await expect(week.locator('[data-rule="411"]')).toContainText('ended');

  // Finishing without a window saves and stays, with a way out.
  await page.getByRole('button', { name: 'Save and go to my work' }).click();
  await expect(page.getByText('Saved. You are not bookable until you add a weekly window.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to my work anyway' })).toHaveAttribute('href', '/provider-dashboard');
  expect(store.sent).toHaveLength(0);
});
