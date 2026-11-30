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

test('a published draft with an accepted request says why it cannot be deleted', async ({ page, request }) => {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  const stamp = Date.now();
  const eventName = `Keep Requests ${stamp}`;
  const start = new Date(Date.now() + 49 * 24 * 60 * 60 * 1000);
  start.setUTCHours(18, 0, 0, 0);
  const startAt = start.toISOString();
  const endAt = new Date(start.getTime() + 4 * 60 * 60 * 1000).toISOString();

  const resource = await postOk(request, '/api/scheduling/resources/', artist.headers, {
    resource_type: 'artist',
    display_name: `Kept Artist ${stamp}`,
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
  const draft = await postOk(request, '/api/events/event-drafts/', organizer.headers, {});
  const patched = await request.patch(`${BACKEND}/api/events/event-drafts/${draft.id}/`, {
    headers: organizer.headers,
    data: {
      current_step: 'review',
      data: {
        steps: publishableSteps(
          {
            name: eventName,
            start_date: startAt,
            end_date: endAt,
            description: 'An event that keeps its accepted request.',
          },
          { location: { lat: -26.1, lon: 28.0, address: '1 Keep Road, Johannesburg' } },
        ),
      },
    },
  });
  expect(patched.ok()).toBeTruthy();
  const created = await postOk(request, '/api/scheduling/requests/create/', organizer.headers, {
    event_draft_id: draft.id,
    resource_id: resource.id,
    start_at: startAt,
    end_at: endAt,
  });
  const requestId = created.id ?? created.request?.id;
  await postOk(request, `/api/scheduling/requests/${requestId}/approve/`, artist.headers, {
    provider_message: 'Accepted',
  });
  const published = await postOk(request, `/api/events/event-drafts/${draft.id}/publish/`, organizer.headers, {});

  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, organizer.tokens);
  // Published rows are represented once as live events, without a draft-delete action.
  await page.goto(`/my-events?event=event-${published.published_event_id}`);
  const details = page.getByRole('complementary', { name: 'Event details' });
  await expect(details).toContainText(eventName);
  await expect(details.getByRole('link', { name: 'Open event page' })).toBeVisible();
  await expect(details.getByRole('button', { name: 'Delete draft' })).toHaveCount(0);
  const refused = await request.delete(`${BACKEND}/api/events/event-drafts/${draft.id}/`, { headers: organizer.headers });
  expect(refused.status()).toBe(409);
  expect(await refused.text()).toContain('1 accepted request(s) not yet booked');
  const kept = await request.get(`${BACKEND}/api/scheduling/requests/${requestId}/`, { headers: organizer.headers });
  expect(kept.ok()).toBeTruthy();
  expect((await kept.json()).status).toBe('approved');
});
