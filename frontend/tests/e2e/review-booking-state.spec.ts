import { test, expect, Page, APIRequestContext } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const BACKEND = 'http://localhost:8000';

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

async function acceptedRequest(page: Page, request: APIRequestContext, label: string) {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  const name = `${label} Artist ${Date.now()}`;
  const start = new Date(Date.now() + 43 * 24 * 60 * 60 * 1000);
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
    data: { current_step: 'review', data: { steps: { step1: { name: `Review ${name}`, start_date: startAt } } } },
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
  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, organizer.tokens);
  return { draftId: draft.id, requestId, name, headers: organizer.headers };
}

async function openPublishBox(page: Page, draftId: number) {
  await page.goto(`/listing/${draftId}/review`);
  await page.getByRole('button', { name: 'Publish listing' }).click();
  const heading = page.getByRole('heading', { name: 'Ready to publish?' });
  await expect(heading).toBeVisible();
  return heading.locator('xpath=../..');
}

test.describe('the publish box shows the real booking state', () => {
  test('an accepted provider with no hold is not called Confirmed', async ({ page, request }) => {
    const { draftId, name } = await acceptedRequest(page, request, 'Unheld');

    const box = await openPublishBox(page, draftId);

    const row = box.getByRole('listitem').filter({ hasText: name });
    await expect(row).toContainText('Will not be booked');
    await expect(box).not.toContainText('Confirmed');
    await expect(box).toContainText('Publishing will not book these');
    await box.screenshot({ path: test.info().outputPath('publish-box-no-hold.png') });
  });

  test('an accepted provider with a live hold stays Confirmed', async ({ page, request }) => {
    const { draftId, requestId, name, headers } = await acceptedRequest(page, request, 'Held');
    await postOk(request, '/api/scheduling/checkout-sessions/start/', headers, {
      event_draft_id: draftId,
      request_ids: [requestId],
    });

    const box = await openPublishBox(page, draftId);

    const row = box.getByRole('listitem').filter({ hasText: name });
    await expect(row).toContainText('Confirmed');
    await expect(box).not.toContainText('Will not be booked');
  });
});
