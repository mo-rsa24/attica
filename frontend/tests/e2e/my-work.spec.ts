import { test, expect, type Page } from '@playwright/test';
import { shot } from './twoLogins';

/*
 * Organizer My work at /my-events, against mocked API routes, so each case
 * controls exactly what every feed answers. Dates are read in Johannesburg time.
 */

type Answer = { status: number; body?: unknown };
type Api = {
  me: Answer;
  events: Answer;
  requests: Answer;
  bookings: Answer;
  chat: Answer;
  deleteDraft: Answer;
  calls: string[];
  organizerReads?: string[];
};

const ok = (body: unknown): Answer => ({ status: 200, body });
const broken = (): Answer => ({ status: 500, body: { detail: 'Server error' } });

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const FAKE_TOKEN = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
  user_id: 1,
  exp: Math.floor(Date.now() / 1000) + 60 * 60,
})}.signature`;

// Each row has exactly the fields MyEventSummarySerializer returns, so these mocks
// cannot supply anything the real API does not. Unknown values are null, as the API sends them.
// A draft and an event share the number 7 and are unrelated. Draft 9 was published as event 12.
const DRAFT_7 = {
  id: 7, name: 'Garden Party Fundraiser', status: 'draft', record_type: 'draft', is_draft: true,
  lifecycle_state: 'draft', current_step: 'step4', readiness_state: 'in_progress', organizer_id: 1, published_at: null,
  scheduled_date: null, scheduled_start_at: null, scheduled_end_at: null, published_event_id: null,
  guest_count: null, reserved_ticket_count: null,
  updated_at: '2026-11-20T10:00:00Z', created_at: '2026-11-20T10:00:00Z',
};
const DRAFT_8 = {
  id: 8, name: 'Mystery Step Draft', status: 'draft', record_type: 'draft', is_draft: true,
  lifecycle_state: 'draft', current_step: 'somewhere-unknown', readiness_state: 'in_progress', organizer_id: 1, published_at: null,
  scheduled_date: '2026-12-20', scheduled_start_at: null, scheduled_end_at: null, published_event_id: null,
  guest_count: 40, reserved_ticket_count: null,
  updated_at: '2026-11-21T10:00:00Z', created_at: '2026-11-21T10:00:00Z',
};
const DRAFT_9 = {
  id: 9, name: 'Sunday Market', status: 'published', record_type: 'draft', is_draft: true,
  lifecycle_state: 'draft', current_step: 'review', readiness_state: 'ready', organizer_id: 1, published_at: '2026-11-22T10:00:00Z',
  scheduled_date: '2026-12-13', scheduled_start_at: '2026-12-13T07:00:00Z', scheduled_end_at: '2026-12-13T12:00:00Z',
  published_event_id: 12, guest_count: 300, reserved_ticket_count: null,
  updated_at: '2026-11-22T10:00:00Z', created_at: '2026-11-10T10:00:00Z',
};
const EVENT_7 = {
  id: 7, name: 'Jazz on the Terrace', status: 'published', record_type: 'event', is_draft: false,
  lifecycle_state: 'published', current_step: null, readiness_state: 'published', organizer_id: 1, published_at: '2026-11-01T10:00:00Z',
  scheduled_date: '2026-12-11', scheduled_start_at: '2026-12-11T17:00:00Z', scheduled_end_at: '2026-12-11T20:00:00Z',
  published_event_id: null, guest_count: 120, reserved_ticket_count: 35,
  updated_at: '2026-11-18T10:00:00Z', created_at: '2026-11-01T10:00:00Z',
};
const EVENT_12 = {
  id: 12, name: 'Sunday Market', status: 'published', record_type: 'event', is_draft: false,
  lifecycle_state: 'published', current_step: null, readiness_state: 'published', organizer_id: 1, published_at: '2026-11-22T10:00:00Z',
  scheduled_date: '2026-12-13', scheduled_start_at: '2026-12-13T07:00:00Z', scheduled_end_at: '2026-12-13T12:00:00Z',
  published_event_id: null, guest_count: 300, reserved_ticket_count: 0,
  updated_at: '2026-11-22T10:00:00Z', created_at: '2026-11-22T10:00:00Z',
};
const MY_EVENTS = { drafts: [DRAFT_7, DRAFT_8, DRAFT_9], published: [EVENT_7, EVENT_12] };

const REQ_HALL = {
  id: 101, event: null, event_draft: 7, resource: 501, resource_type: 'venue', resource_display_name: 'Sample Hall',
  status: 'approved', workflow_state: 'awaiting_checkout', requested_start_at: null, requested_end_at: null,
  created_at: '2026-11-21T10:00:00Z',
};
const REQ_BAND = {
  id: 102, event: 7, event_draft: null, resource: 502, resource_type: 'artist', resource_display_name: 'Sample Live Band',
  status: 'approved', workflow_state: 'booked', requested_start_at: '2026-12-11T17:00:00Z',
  requested_end_at: '2026-12-11T20:00:00Z', created_at: '2026-11-15T10:00:00Z',
};
const REQ_SOUND = {
  id: 103, event: null, event_draft: 9, resource: 503, resource_type: 'vendor', resource_display_name: 'Sample Sound Hire',
  status: 'counter_proposed', workflow_state: 'counter_proposed',
  requested_start_at: '2026-12-13T07:00:00Z', requested_end_at: '2026-12-13T12:00:00Z',
  counter_start_at: '2026-12-13T08:00:00Z', counter_end_at: '2026-12-13T12:00:00Z', counter_rate: null,
  created_at: '2026-11-23T10:00:00Z',
};
const BOOK_BAND = {
  id: 201, event: 7, source_request: 102, resource: 502, resource_type: 'artist',
  resource_display_name: 'Sample Live Band', status: 'confirmed', agreed_price: '6500',
  start_at: '2026-12-11T17:00:00Z', end_at: '2026-12-11T20:00:00Z', created_at: '2026-11-16T10:00:00Z',
};

function freshApi(overrides: Partial<Api> = {}): Api {
  return {
    me: ok({ id: 1, username: 'mock-organizer', roles: ['EVENT_ORGANIZER'] }),
    events: ok(MY_EVENTS),
    requests: ok([REQ_HALL, REQ_BAND, REQ_SOUND]),
    bookings: ok([BOOK_BAND]),
    chat: ok([]),
    deleteDraft: { status: 204 },
    calls: [],
    ...overrides,
  };
}

async function openMyWork(page: Page, api: Api, path = '/my-events', role = 'EVENT_ORGANIZER') {
  await page.addInitScript(({ token, currentRole }) => {
    localStorage.setItem('tokens', JSON.stringify({ access: token, refresh: token }));
    localStorage.setItem('currentRole', currentRole);
    if (!localStorage.getItem('eventCreationStore')) {
      localStorage.setItem('eventCreationStore', JSON.stringify({ event: { id: 99 }, current_step: 'step1' }));
    }
  }, { token: FAKE_TOKEN, currentRole: role });
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const sent = route.request();
    const url = new URL(sent.url());
    const method = sent.method();
    api.calls.push(`${method} ${url.pathname}`);
    if (method === 'GET' && (url.pathname === '/api/events/my-events/' || url.searchParams.get('role') === 'organizer')) {
      (api.organizerReads ??= []).push(url.pathname);
    }
    let answer: Answer = ok([]);
    if (url.pathname === '/api/accounts/me/') answer = api.me;
    else if (url.pathname === '/api/events/my-events/') answer = api.events;
    else if (url.pathname === '/api/scheduling/requests/') answer = api.requests;
    else if (url.pathname === '/api/scheduling/bookings/') answer = api.bookings;
    else if (url.pathname === '/api/chat/bookings/') answer = api.chat;
    else if (method === 'DELETE' && /^\/api\/events\/event-drafts\/\d+\/$/.test(url.pathname)) answer = api.deleteDraft;
    try {
      await route.fulfill({
        status: answer.status,
        contentType: 'application/json',
        body: answer.status === 204 ? '' : JSON.stringify(answer.body ?? {}),
      });
    } catch {
      // React's development double-mount aborts its first fetches; those need no answer.
    }
  });
  await page.goto(path);
}

const eventList = (page: Page) => page.getByRole('region', { name: 'Your events' });
const detail = (page: Page) => page.getByRole('complementary', { name: 'Event details' });
const rowFor = (page: Page, key: string) => eventList(page).locator(`[data-row="${key}"]`);
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) });

test.use({ timezoneId: 'Africa/Johannesburg' });

test.describe('organizer My work', () => {
  test('one row per event, providers matched by the record they name, and no invented dates', async ({ page }) => {
    const api = freshApi();
    // Beside the 232 px rail, the two columns start above a 1392 px window.
    await page.setViewportSize({ width: 1440, height: 900 });
    await openMyWork(page, api);

    const rows = eventList(page).locator('[data-row]');
    await expect(rows).toHaveCount(4);
    // Dated events first in date order, the undated draft last; the published draft and its event are one row.
    expect(await rows.evaluateAll((all) => all.map((row) => row.getAttribute('data-row'))))
      .toEqual(['event-7', 'event-12', 'draft-8', 'draft-7']);
    await expect(eventList(page).getByText('Sunday Market', { exact: true })).toHaveCount(1);

    await expect(rowFor(page, 'draft-7').getByLabel('No date set')).toBeVisible();
    await expect(page.getByText(/1970|Invalid Date|NaN/)).toHaveCount(0);

    // Desktop: the detail sits beside the list.
    const listBox = await eventList(page).boundingBox();
    const detailBox = await detail(page).boundingBox();
    expect(detailBox!.x).toBeGreaterThanOrEqual(listBox!.x + listBox!.width - 1);
    await shot(page, 'my-work-desktop');
    // One column on a 1280 px window: the detail sits under the list.
    await page.setViewportSize({ width: 1280, height: 720 });
    const stackedList = await eventList(page).boundingBox();
    const stackedDetail = await detail(page).boundingBox();
    expect(stackedDetail!.y).toBeGreaterThanOrEqual(stackedList!.y + stackedList!.height - 1);
    await page.setViewportSize({ width: 1440, height: 900 });

    // Event 7 is selected first: its booking, never draft 7's request.
    await expect(detail(page)).toContainText('Jazz on the Terrace');
    await expect(detail(page)).toContainText(/Fri 11 Dec( \d{4})?, 19:00 to 22:00, 120 guests, 35 tickets reserved/);
    await expect(rowFor(page, 'event-7')).toContainText('120 guests, 35 reserved');
    const band = detail(page).locator('[data-person="booking-201"]');
    await expect(band).toContainText('Sample Live Band');
    await expect(band).toContainText('Booked');
    await expect(band.getByRole('link', { name: 'Open, Sample Live Band' })).toHaveAttribute('href', '/booking-detail/201');
    await expect(detail(page)).not.toContainText('Sample Hall');
    await expect(detail(page).getByRole('link', { name: 'Open event page' })).toHaveAttribute('href', '/events/7');
    await expect(detail(page).getByRole('link', { name: 'Find providers' })).toHaveAttribute('href', '/services?event=7');
    await expect(detail(page).getByRole('button', { name: 'Delete draft' })).toHaveCount(0);

    // Draft 7: its own request, nothing of event 7's.
    await rowFor(page, 'draft-7').click();
    await expect(detail(page)).toContainText('Garden Party Fundraiser');
    await expect(detail(page)).toContainText('Date not set, guest count not set');
    await expect(detail(page)).not.toContainText('reserved');
    await expect(detail(page)).toContainText('Sample Hall accepted. Hold the slot so it becomes a booking.');
    const hall = detail(page).locator('[data-person="request-101"]');
    await expect(hall).toContainText('Accepted, hold needed');
    await expect(hall.getByRole('link', { name: 'Open, Sample Hall' })).toHaveAttribute('href', '/booking-request/101');
    await expect(detail(page)).not.toContainText('Sample Live Band');
    await expect(detail(page).getByRole('link', { name: 'Add providers' })).toHaveAttribute('href', '/events/new?draft=7&section=people');
    await expect(detail(page).getByRole('link', { name: 'Continue editing' })).toHaveAttribute('href', '/events/new?draft=7');

    // The published draft's request reaches the live row through the draft it names.
    await rowFor(page, 'event-12').click();
    await expect(detail(page)).toContainText('Live');
    // A real zero from the API is shown as zero, not hidden and not replaced.
    await expect(detail(page)).toContainText(/Sun 13 Dec( \d{4})?, 09:00 to 14:00, 300 guests, 0 tickets reserved/);
    await expect(detail(page).getByRole('link', { name: 'Continue editing' })).toHaveCount(0);
    await expect(detail(page).locator('[data-person="request-103"]')).toContainText('New time proposed');
    await expect(detail(page).getByRole('link', { name: 'Open event page' })).toHaveAttribute('href', '/events/12');
    await expect(detail(page).getByRole('button', { name: 'Delete draft' })).toHaveCount(0);

    await expect(tab(page, 'All')).toContainText('4');
    await expect(tab(page, 'Needs you')).toContainText('2');
    await expect(tab(page, 'Drafts')).toContainText('2');
    await expect(tab(page, 'Live')).toContainText('2');
    await expect(tab(page, 'Requests')).toContainText('2');
    await expect(tab(page, 'Bookings')).toContainText('1');

    await tab(page, 'Needs you').click();
    await expect(eventList(page).locator('[data-row]')).toHaveCount(2);

    // Requests: the open ones only; the request that became a booking is under Bookings.
    await tab(page, 'Requests').click();
    const requests = page.getByRole('region', { name: 'Booking requests' });
    await expect(requests.locator('[data-person]')).toHaveCount(2);
    await expect(requests.getByRole('link', { name: 'Open Sample Hall for Garden Party Fundraiser' }))
      .toHaveAttribute('href', '/booking-request/101');
    await expect(requests.getByRole('link', { name: 'Open Sample Sound Hire for Sunday Market' }))
      .toHaveAttribute('href', '/booking-request/103');
    await expect(requests).not.toContainText('Sample Live Band');

    // The tab is kept in the address, so a reload comes back to it.
    await expect(page).toHaveURL(/tab=requests/);
    await page.reload();
    await expect(tab(page, 'Requests')).toHaveAttribute('aria-selected', 'true');

    await tab(page, 'Bookings').click();
    const bookings = page.getByRole('region', { name: 'Bookings' });
    await expect(bookings.getByRole('link', { name: 'Open Sample Live Band for Jazz on the Terrace' }))
      .toHaveAttribute('href', '/booking-detail/201');
  });

  test('every draft resumes in the workspace by its own id, whatever step it saved, and a stale selection falls back', async ({ page }) => {
    const api = freshApi();
    await openMyWork(page, api, '/my-events?event=draft-8');

    await expect(detail(page)).toContainText('Mystery Step Draft');
    await expect(detail(page)).toContainText(/Sun 20 Dec( \d{4})?, 40 guests/);
    await expect(rowFor(page, 'draft-8')).toContainText('Dec');
    // An unknown saved step changes nothing: the workspace reads the draft's saved data, not its step.
    await expect(detail(page).getByRole('link', { name: 'Continue editing' })).toHaveAttribute('href', '/events/new?draft=8');
    await expect(detail(page).getByRole('link', { name: 'Add providers' })).toHaveAttribute('href', '/events/new?draft=8&section=people');
    await expect(detail(page).locator('a[href*="/listing/"]')).toHaveCount(0);

    await rowFor(page, 'draft-7').click();
    await expect(page).toHaveURL(/event=draft-7/);
    await expect(detail(page).getByRole('link', { name: 'Continue editing' })).toHaveAttribute('href', '/events/new?draft=7');

    await page.goto('/my-events?event=draft-999');
    await expect(rowFor(page, 'event-7')).toHaveAttribute('aria-pressed', 'true');
    await expect(detail(page)).toContainText('Jazz on the Terrace');
  });

  test('when some feeds fail, the rest shows, nothing false is claimed, and only the failed ones retry', async ({ page }) => {
    const api = freshApi({ requests: broken(), chat: broken() });
    await openMyWork(page, api);

    const warning = page.getByRole('alert').filter({ hasText: 'Some provider details could not be loaded' });
    await expect(warning).toContainText('booking requests, chat bookings');
    await expect(rowFor(page, 'event-7')).toBeVisible();
    await expect(detail(page).locator('[data-person="booking-201"]')).toContainText('Sample Live Band');
    await expect(detail(page)).toContainText('Provider status could not be loaded');
    await expect(eventList(page).locator('.mw-mini')).toHaveCount(0);

    await rowFor(page, 'draft-7').click();
    await expect(detail(page)).not.toContainText('No provider has been requested yet.');

    await tab(page, 'Requests').click();
    const requests = page.getByRole('region', { name: 'Booking requests' });
    await expect(requests.getByRole('alert')).toContainText('could not be loaded: booking requests, chat bookings');

    // Development mode mounts twice, so count what the retry adds rather than totals.
    const count = (call: string) => api.calls.filter((made) => made === call).length;
    const before = {
      events: count('GET /api/events/my-events/'),
      bookings: count('GET /api/scheduling/bookings/'),
      requests: count('GET /api/scheduling/requests/'),
      chat: count('GET /api/chat/bookings/'),
    };
    api.requests = ok([REQ_HALL, REQ_BAND, REQ_SOUND]);
    api.chat = ok([]);
    await requests.getByRole('button', { name: 'Try again' }).click();
    await expect(requests.locator('[data-person="request-101"]')).toBeVisible();
    await expect(page.getByText('Some provider details could not be loaded')).toHaveCount(0);
    expect(count('GET /api/events/my-events/')).toBe(before.events);
    expect(count('GET /api/scheduling/bookings/')).toBe(before.bookings);
    expect(count('GET /api/scheduling/requests/')).toBe(before.requests + 1);
    expect(count('GET /api/chat/bookings/')).toBe(before.chat + 1);
  });

  test('when the events feed fails it says so and Try again recovers', async ({ page }) => {
    const api = freshApi({ events: broken() });
    await openMyWork(page, api);

    const failure = page.getByRole('alert').filter({ hasText: 'Your events could not be loaded.' });
    await expect(failure).toBeVisible();
    await expect(eventList(page)).toHaveCount(0);

    api.events = ok(MY_EVENTS);
    await failure.getByRole('button', { name: 'Try again' }).click();
    await expect(eventList(page).locator('[data-row]')).toHaveCount(4);
    await expect(failure).toHaveCount(0);
  });

  test('a draft is deleted only after confirming, a refusal keeps it, and the event with its number stays', async ({ page }) => {
    const api = freshApi({ deleteDraft: { status: 409, body: { detail: 'This draft cannot be deleted right now.' } } });
    await openMyWork(page, api, '/my-events?event=draft-7');
    const deletes = () => api.calls.filter((call) => call.startsWith('DELETE '));

    await detail(page).getByRole('button', { name: 'Delete draft' }).click();
    const confirm = detail(page).getByRole('alert').filter({ hasText: 'Delete this draft? This cannot be undone.' });
    await expect(confirm).toBeVisible();
    expect(deletes()).toEqual([]);

    await confirm.getByRole('button', { name: 'Delete draft' }).click();
    await expect(confirm).toContainText('This draft cannot be deleted right now.');
    expect(deletes()).toEqual(['DELETE /api/events/event-drafts/7/']);
    await expect(rowFor(page, 'draft-7')).toBeVisible();

    await confirm.getByRole('button', { name: 'Keep draft' }).click();
    await expect(confirm).toHaveCount(0);

    api.deleteDraft = { status: 204 };
    await detail(page).getByRole('button', { name: 'Delete draft' }).click();
    await detail(page).getByRole('alert').getByRole('button', { name: 'Delete draft' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Draft deleted.' })).toBeVisible();
    await expect(rowFor(page, 'draft-7')).toHaveCount(0);
    await expect(rowFor(page, 'event-7')).toBeVisible();
    await expect(eventList(page).locator('[data-row]')).toHaveCount(3);
    expect(deletes()).toEqual(['DELETE /api/events/event-drafts/7/', 'DELETE /api/events/event-drafts/7/']);
    // Another draft's saved wizard progress is not wiped.
    expect(await page.evaluate(() => localStorage.getItem('eventCreationStore'))).toContain('"id":99');
  });

  test('on a phone the detail stacks under the list and opens in view', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const api = freshApi();
    await openMyWork(page, api);

    await expect(rowFor(page, 'event-7')).toBeVisible();
    const listBox = await eventList(page).boundingBox();
    const detailBox = await detail(page).boundingBox();
    expect(detailBox!.y).toBeGreaterThanOrEqual(listBox!.y + listBox!.height - 1);
    expect(await page.locator('.mw-wrap').evaluate((wrap) => wrap.scrollWidth <= wrap.clientWidth)).toBe(true);

    await rowFor(page, 'draft-7').click();
    await expect(detail(page)).toContainText('Garden Party Fundraiser');
    await expect(detail(page).getByRole('heading', { name: 'Garden Party Fundraiser' })).toBeInViewport();
    await shot(page, 'my-work-phone');
  });

  test('a provider role still gets its own screen, and no organizer feed is asked for', async ({ page }) => {
    const api = freshApi({ me: ok({ id: 2, username: 'mock-artist', roles: ['ARTIST'] }) });
    await openMyWork(page, api, '/my-events', 'ARTIST');

    await expect(page.getByRole('heading', { name: 'Track your artist bookings' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'My work' })).toHaveCount(0);
    expect(api.calls).not.toContain('GET /api/events/my-events/');
  });
});

test('uses the Django schedule fields without shifting the stored calendar day, and a retired step 2 still resumes by id', async ({page}) => {
  const cityEvent = {...EVENT_7, scheduled_date: '2026-12-11', scheduled_start_at: '2026-12-11T23:00:00Z', scheduled_end_at: null};
  const oldDraft = {...DRAFT_7, current_step: 'step2'};
  await openMyWork(page, freshApi({events: ok({drafts: [oldDraft], published: [cityEvent]})}));
  await expect(detail(page)).toContainText(/Fri 11 Dec( \d{4})?, 01:00, 120 guests/);
  await rowFor(page, 'draft-7').click();
  await expect(detail(page)).toContainText('Date not set');
  await expect(detail(page).getByRole('link', {name: 'Continue editing'})).toHaveAttribute('href', '/events/new?draft=7');
});

test('summary values come only from guest_count, scheduled_end_at and reserved_ticket_count', async ({page}) => {
  // Old or look-alike names carry values here; none of them may reach the screen.
  const decoy = {
    ...EVENT_7, guest_count: null, reserved_ticket_count: null, scheduled_end_at: null,
    guests: 999, tickets_reserved: 77, reserved_count: 66, tickets_sold: 55, end_date: '2026-12-11T21:00:00Z',
    end_at: '2026-12-11T21:00:00Z', start_date: '2026-01-01T10:00:00Z', data: {steps: {step1: {guest_count: 444}}},
  };
  await openMyWork(page, freshApi({events: ok({drafts: [], published: [decoy]}), requests: ok([]), bookings: ok([])}));
  await expect(detail(page)).toContainText(/Fri 11 Dec( \d{4})?, 19:00, guest count not set/);
  for (const invented of ['999', '444', '77', '66', '55', '23:00', 'reserved', '0 guests']) {
    await expect(detail(page)).not.toContainText(invented);
  }
  await expect(rowFor(page, 'event-7')).toContainText('guest count not set');
  await expect(rowFor(page, 'event-7')).not.toContainText('reserved');

  // A value of the wrong type is unknown, never coerced into a count.
  const wrongTypes = {...EVENT_7, guest_count: '120', reserved_ticket_count: -1, scheduled_end_at: 'not a time'};
  await page.unrouteAll({behavior: 'ignoreErrors'});
  await openMyWork(page, freshApi({events: ok({drafts: [], published: [wrongTypes]}), requests: ok([]), bookings: ok([])}));
  await expect(detail(page)).toContainText(/Fri 11 Dec( \d{4})?, 19:00, guest count not set/);
  await expect(detail(page)).not.toContainText('reserved');
  await expect(page.getByText(/Invalid Date|NaN/)).toHaveCount(0);
});

for (const width of [1280, 390]) {
  for (const status of ['draft', 'pending', 'successful']) {
    test(`legacy ${status} unmatched actions at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 844});
      const record = {id: 301, event: 999, provider_username: 'Synthetic provider', provider_type: 'artist',
        status, bid_amount: '12.35', final_amount: null, currency: 'ZAR', chatroom_id: 81,
        notes: 'Synthetic note '.repeat(30)};
      const api = freshApi({events: ok({drafts: [], published: []}), requests: ok([]), bookings: ok([]), chat: ok([record])});
      await openMyWork(page, api, `/my-events?tab=${status === 'successful' ? 'bookings' : 'requests'}`);
      let posts = 0;
      await page.route('**/api/chat/bookings/301/cancel/', async route => {
        posts++;
        if (posts === 1) await route.fulfill({status: 409, json: {detail: 'Synthetic policy refusal'}});
        else { record.status = 'cancelled'; await route.fulfill({json: record}); }
      });
      const row = page.locator('[data-person="chat-301"]');
      await expect(row).toContainText(/Bid.*12[.,]35/);
      await expect(row).toContainText(record.notes.trim());
      await expect(row.getByRole('link', {name: /Open/})).toHaveAttribute('href', '/legacy-bookings/301');
      await expect(row.getByRole('link', {name: /Message/})).toHaveAttribute('href', '/dm/81');
      await row.getByRole('button', {name: 'Cancel, Synthetic provider', exact: true}).click();
      await row.getByRole('button', {name: 'Keep Synthetic provider'}).click();
      expect(posts).toBe(0);
      await row.getByRole('button', {name: 'Cancel, Synthetic provider', exact: true}).click();
      await row.getByRole('button', {name: 'Yes, cancel Synthetic provider'}).click();
      await expect(row.getByRole('alert')).toHaveText('Synthetic policy refusal');
      await row.getByRole('button', {name: 'Yes, cancel Synthetic provider'}).click();
      await expect(page.getByRole('status')).toContainText('Booking cancelled.');
      expect(posts).toBe(2);
      expect(api.calls.some(call => call.includes('/rooms/with/'))).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}

test('unknown legacy status and zero final amount remain truthful', async ({page}) => {
  await openMyWork(page, freshApi({chat: ok([{id: 301, status: 'future_state', final_amount: '0.00',
    bid_amount: '99.99', currency: 'USD', provider_username: 'Synthetic zero'}])}), '/my-events?tab=requests');
  const row = page.locator('[data-person="chat-301"]');
  await expect(row).toContainText('Status unknown');
  await expect(row).toContainText(/Final.*0[.,]00/);
  await expect(row).toContainText('Chat unavailable');
  await expect(row.getByRole('button', {name: /Cancel/})).toHaveCount(0);
});

test('explicit legacy detail never reads a colliding scheduling request; old bookmark remains compatible', async ({page}) => {
  const api = freshApi();
  await openMyWork(page, api);
  await page.route('**/api/chat/bookings/301/', route => route.fulfill({json: {
    id: 301, provider_username: 'Synthetic legacy', status: 'pending', notes: 'Legacy-only note', bid_amount: '12.35',
  }}));
  let schedulingReads = 0;
  let schedulingStatus = 200;
  await page.route('**/api/scheduling/requests/301/', route => {
    schedulingReads++;
    return route.fulfill({status: schedulingStatus, json: {id: 301, status: 'pending', event_title: 'Wrong source'}});
  });
  await page.goto('/legacy-bookings/301');
  await expect(page.getByText('Legacy-only note', {exact: true}).first()).toBeVisible();
  expect(schedulingReads).toBe(0);
  schedulingStatus = 404;
  await page.goto('/bookings/301');
  await expect(page.getByText('Legacy-only note', {exact: true}).first()).toBeVisible();
});

for (const role of ['EVENT_ORGANIZER', 'ORGANIZER', 'ARTIST', 'SERVICE_PROVIDER', 'VENDOR', 'VENUE_MANAGER', 'VENUE', 'TICKET_BUYER']) {
  test(`active multi-role workspace respects ${role}`, async ({page}) => {
    const api = freshApi({me: ok({id: 1, username: 'synthetic-multi', roles: ['EVENT_ORGANIZER', role]})});
    await openMyWork(page, api, '/my-events', role);
    if (['EVENT_ORGANIZER', 'ORGANIZER'].includes(role)) {
      await expect(page.getByRole('heading', {name: 'My work', exact: true})).toBeVisible();
    } else {
      await expect(page.getByRole('heading', {name: 'My work', exact: true})).toHaveCount(0);
      expect(api.organizerReads ?? []).toHaveLength(0);
      if (role === 'TICKET_BUYER') await expect(page).toHaveURL(/dashboard\/tickets/);
    }
  });
}

test('switching roles replaces My work without leaving its route', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await openMyWork(page, freshApi({me: ok({id: 1, username: 'synthetic-multi', roles: ['EVENT_ORGANIZER', 'ARTIST']})}));
  await page.getByRole('button', {name: 'Your account, Organizer', exact: true}).click();
  await page.getByRole('menuitemradio', {name: 'Artist', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'My work', exact: true})).toHaveCount(0);
  // The rail's account button is named after the role in use.
  await page.getByRole('button', {name: 'Your account, Artist', exact: true}).click();
  await page.getByRole('menuitemradio', {name: 'Organizer', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'My work', exact: true})).toBeVisible();
  await expect(page).toHaveURL(/my-events/);
});

test('provider messaging is explicit, reports failure, and then opens returned room', async ({page}) => {
  await openMyWork(page, freshApi({bookings: ok([{...BOOK_BAND, resource_owner_username: 'synthetic-band'}])}), '/my-events?tab=bookings');
  let attempts = 0;
  await page.route('**/api/chat/rooms/with/synthetic-band/', route => {
    attempts++;
    return route.fulfill(attempts === 1 ? {status: 503, json: {}} : {json: {id: 81}});
  });
  const row = page.locator('[data-person="booking-201"]');
  await expect(row).toBeVisible();
  expect(attempts).toBe(0);
  await row.getByRole('button', {name: 'Message, Sample Live Band'}).click();
  await expect(row.getByRole('alert')).toContainText('could not be opened');
  await row.getByRole('button', {name: 'Message, Sample Live Band'}).click();
  await expect(page).toHaveURL(/\/dm\/81$/);
  expect(attempts).toBe(2);
});

test('legacy details and My work require login', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.removeItem('tokens');
    localStorage.removeItem('currentRole');
  });
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({status: 401, json: {detail: 'Synthetic anonymous'}}));
  await page.goto('/legacy-bookings/301');
  await expect(page).toHaveURL(/login/);
  await page.goto('/my-events');
  await expect(page).toHaveURL(/login/);
});

test('old organizer dashboard bookmark keeps the selected My work tab for an organizer', async ({page}) => {
  await openMyWork(page, freshApi(), '/dashboard/organizer?tab=requests');
  await expect(page).toHaveURL(/\/my-events\?tab=requests$/);
  await expect(tab(page, 'Requests')).toHaveAttribute('aria-selected', 'true');
});

test('an organizer bookmark respects a multi-role user in artist mode', async ({page}) => {
  const api = freshApi({me: ok({id: 1, username: 'synthetic-multi', roles: ['EVENT_ORGANIZER', 'ARTIST']})});
  await openMyWork(page, api, '/dashboard/organizer?tab=requests', 'ARTIST');
  await expect(page).toHaveURL(/\/provider-dashboard$/);
  expect(api.organizerReads ?? []).toHaveLength(0);
});
