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

test('event rows say no providers are booked while one is only held, and count waiting requests', async ({ page, request }) => {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  const stamp = Date.now();
  const name = `Card Artist ${stamp}`;
  const booked = await newRequest(request, organizer, artist, name, 65);
  await postOk(request, `/api/scheduling/requests/${booked.requestId}/approve/`, artist.headers, {
    provider_message: 'Accepted',
  });
  await postOk(request, '/api/scheduling/checkout-sessions/start/', organizer.headers, {
    event_draft_id: booked.draftId, request_ids: [booked.requestId],
  });
  const waiting = await newRequest(request, organizer, artist, `Waiting Card ${stamp}`, 66);
  const read = async (path: string) => {
    const response = await request.get(`${BACKEND}${path}`, { headers: organizer.headers });
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    const records = Array.isArray(body) ? body : body.results;
    expect(Array.isArray(body) || !body.next, 'fixture feed fits on one page').toBeTruthy();
    return records;
  };
  const requests = await read('/api/scheduling/requests/?role=organizer');
  const bookings = await read('/api/scheduling/bookings/?role=organizer');
  const confirmed = bookings.filter((b: { source_request: number; status: string }) =>
    b.source_request === booked.requestId && b.status === 'confirmed');
  const pending = requests.filter((r: { event_draft: number; status: string }) =>
    r.event_draft === waiting.draftId && ['pending', 'counter_proposed'].includes(r.status));
  // A provider held on a draft is not a confirmed booking until the event is published.
  expect(confirmed).toHaveLength(0);
  expect(pending).toHaveLength(1);
  await page.addInitScript((tokens) => {
    localStorage.setItem('tokens', JSON.stringify(tokens));
    localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
  }, organizer.tokens);
  await page.goto('/my-events');
  const bookedRow = page.locator(`[data-row="draft-${booked.draftId}"]`);
  const waitingRow = page.locator(`[data-row="draft-${waiting.draftId}"]`);
  await expect(bookedRow).toContainText('No providers booked yet');
  await expect(bookedRow).not.toContainText('request waiting');
  await expect(waitingRow).toContainText(`${pending.length} request waiting`);
  await expect(waitingRow).toContainText('No providers booked yet');
});
