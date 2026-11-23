import { test, expect, Page, APIRequestContext } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import { publishableSteps } from './publishable';

const BACKEND = 'http://127.0.0.1:8000';

async function login(request: APIRequestContext, username: string) {
  const res = await request.post(`${BACKEND}/api/accounts/login/`, {
    data: { username, password: E2E_ORGANIZER.password },
  });
  expect(res.ok()).toBeTruthy();
  const tokens = await res.json();
  return { tokens, headers: { Authorization: `Bearer ${tokens.access}` } };
}

async function postOk(
  request: APIRequestContext,
  path: string,
  headers: Record<string, string>,
  data: Record<string, unknown>,
) {
  const res = await request.post(`${BACKEND}${path}`, { headers, data });
  expect(res.ok(), `${path}: ${await res.text()}`).toBeTruthy();
  return res.json();
}

async function newRequest(
  request: APIRequestContext,
  organizer: { headers: Record<string, string> },
  artist: { headers: Record<string, string> },
  name: string,
  daysAhead: number,
) {
  const start = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  start.setUTCHours(18, 0, 0, 0);
  const startAt = start.toISOString();
  const endAt = new Date(start.getTime() + 4 * 60 * 60 * 1000).toISOString();
  const resource = await postOk(request, '/api/scheduling/resources/', artist.headers, {
    resource_type: 'artist',
    display_name: name,
    timezone: 'UTC',
    city: 'Johannesburg',
    is_active: true,
  });
  await postOk(request, '/api/scheduling/availability-slots/', artist.headers, {
    resource: resource.id,
    start_at: startAt,
    end_at: endAt,
    capacity_total: 1,
    is_bookable: true,
  });
  const draft = await (
    await request.post(`${BACKEND}/api/events/event-drafts/`, { headers: organizer.headers })
  ).json();
  const patched = await request.patch(`${BACKEND}/api/events/event-drafts/${draft.id}/`, {
    headers: organizer.headers,
    data: { current_step: 'review', data: { steps: publishableSteps({ name: `Totals ${name}`, start_date: startAt }) } },
  });
  expect(patched.ok()).toBeTruthy();
  const created = await postOk(request, '/api/scheduling/requests/create/', organizer.headers, {
    event_draft_id: draft.id,
    resource_id: resource.id,
    start_at: startAt,
    end_at: endAt,
  });
  return { draftId: draft.id, requestId: created.id ?? created.request?.id };
}

async function readCards(page: Page) {
  await page.goto('/dashboard/organizer');
  const card = (title: string) => page.locator('p', { hasText: new RegExp(`^${title}$`) }).locator('xpath=../p[2]');
  await expect(card('Pending Responses')).toBeVisible();
  await page.waitForLoadState('networkidle');
  return {
    pending: Number(await card('Pending Responses').innerText()),
    confirmed: Number(await card('Confirmed').innerText()),
    total: Number(await card('Total Bookings').innerText()),
  };
}

test('the dashboard cards count marketplace requests and bookings', async ({ page, request }) => {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, organizer.tokens);
  const before = await readCards(page);

  const stamp = Date.now();
  const waitingName = `Waiting Artist ${stamp}`;
  await newRequest(request, organizer, artist, waitingName, 45);
  const booked = await newRequest(request, organizer, artist, `Booked Artist ${stamp}`, 46);
  await postOk(request, `/api/scheduling/requests/${booked.requestId}/approve/`, artist.headers, {
    provider_message: 'Accepted',
  });
  await postOk(request, '/api/scheduling/checkout-sessions/start/', organizer.headers, {
    event_draft_id: booked.draftId,
    request_ids: [booked.requestId],
  });
  await postOk(request, `/api/events/event-drafts/${booked.draftId}/publish/`, organizer.headers, {});

  const after = await readCards(page);

  expect(after.pending - before.pending).toBe(1);
  expect(after.confirmed - before.confirmed).toBe(1);
  // One waiting request, and one request that became a booking, counted once.
  expect(after.total - before.total).toBe(2);

  await page.locator('p', { hasText: /^Pending Responses$/ }).click();
  await expect(page.getByRole('heading', { name: 'Booking Requests' })).toBeVisible();
  await expect(page.getByText(waitingName, { exact: true })).toBeVisible();
});

test('Total Bookings leaves out declined and withdrawn requests', async ({ page, request }) => {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, organizer.tokens);
  const before = await readCards(page);

  const stamp = Date.now();
  const declined = await newRequest(request, organizer, artist, `Declined Artist ${stamp}`, 47);
  await postOk(request, `/api/scheduling/requests/${declined.requestId}/decline/`, artist.headers, {
    provider_message: 'Not available',
  });
  const withdrawn = await newRequest(request, organizer, artist, `Withdrawn Artist ${stamp}`, 48);
  await postOk(request, `/api/scheduling/requests/${withdrawn.requestId}/withdraw/`, organizer.headers, {});

  const after = await readCards(page);

  expect(after.total).toBe(before.total);
  expect(after.pending).toBe(before.pending);
  expect(after.confirmed).toBe(before.confirmed);
});
