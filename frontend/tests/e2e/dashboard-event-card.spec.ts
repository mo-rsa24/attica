import { test, expect, APIRequestContext } from '@playwright/test';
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

test('event card matches scheduling bookings and waiting requests', async ({ page, request }) => {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  await page.addInitScript(tokens => localStorage.setItem('tokens', JSON.stringify(tokens)), organizer.tokens);
  const booked = await newRequest(request, organizer, artist, `Card Artist ${Date.now()}`, 60);
  await postOk(request, `/api/scheduling/requests/${booked.requestId}/approve/`, artist.headers, {});
  await postOk(request, '/api/scheduling/checkout-sessions/start/', organizer.headers, {
    event_draft_id: booked.draftId, request_ids: [booked.requestId],
  });
  await postOk(request, `/api/events/event-drafts/${booked.draftId}/publish/`, organizer.headers, {});
  const waiting = await newRequest(request, organizer, artist, `Waiting Card ${Date.now()}`, 61);
  const responses = [
    page.waitForResponse(r => r.url().includes('/api/scheduling/bookings/?role=organizer')),
    page.waitForResponse(r => r.url().includes('/api/scheduling/requests/?role=organizer')),
  ];
  await page.goto('/dashboard/organizer');
  const [bookingResponse, requestResponse] = await Promise.all(responses);
  expect(bookingResponse.ok()).toBeTruthy();
  expect(requestResponse.ok()).toBeTruthy();
  const bookingData = await bookingResponse.json();
  const requestData = await requestResponse.json();
  const bookings = Array.isArray(bookingData) ? bookingData : bookingData.results;
  const requests = Array.isArray(requestData) ? requestData : requestData.results;
  const booking = bookings.find(b => b.source_request === booked.requestId);
  expect(booking).toBeTruthy();
  await page.getByRole('button', { name: 'All Bookings', exact: true }).click();
  const card = page.getByTestId(`event-card-event-${booking.event}`);
  await expect(card.getByTestId('event-start')).toHaveText(/\w{3} \d{1,2} \w{3} \d{4}, \d{2}:\d{2}/);
  const count = bookings.filter(b => b.event === booking.event && b.status === 'confirmed').length;
  expect(count).toBeGreaterThan(0);
  await expect(card.getByTestId('event-providers')).toHaveText(new RegExp(`^${count} providers? booked:`));
  const waitingCard = page.getByTestId(`event-card-draft-${waiting.draftId}`);
  const pending = requests.filter(r => r.event_draft === waiting.draftId && ['pending', 'counter_proposed'].includes(r.status)).length;
  expect(pending).toBeGreaterThan(0);
  await expect(waitingCard.getByTestId('event-waiting')).toHaveText(`${pending} request${pending === 1 ? '' : 's'} waiting`);
});
