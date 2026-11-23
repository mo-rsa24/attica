import { test, expect, Page, APIRequestContext } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import { publishableSteps } from './publishable';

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

// One accepted request on a new draft, with no checkout hold.
async function acceptedRequestWithoutHold(page: Page, request: APIRequestContext) {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  const name = `Skipped Artist ${Date.now()}`;

  const start = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000);
  start.setUTCHours(18, 0, 0, 0);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const startAt = start.toISOString();
  const endAt = end.toISOString();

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
    data: {
      current_step: 'review',
      data: { steps: publishableSteps({ name: `Skipped publish ${name}`, start_date: startAt }) },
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

  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, organizer.tokens);

  return { draftId: draft.id, requestId, resourceId: resource.id, name, headers: organizer.headers };
}

async function publishFromReview(page: Page, draftId: number) {
  const published = page.waitForResponse(
    (res) => res.url().endsWith(`/api/events/event-drafts/${draftId}/publish/`) && res.request().method() === 'POST',
  );
  await page.getByRole('button', { name: /^(Publish listing|Republish)$/ }).click();
  await page.getByRole('button', { name: 'Publish now' }).click();
  expect((await published).ok()).toBeTruthy();
}

test('publish names an accepted request it skipped, and holding it then publishing books it', async ({ page, request }) => {
  const { draftId, requestId, resourceId, name, headers } = await acceptedRequestWithoutHold(page, request);
  const notBooked = page.getByRole('region', { name: 'Accepted but not booked' });

  await page.goto(`/listing/${draftId}/review`);
  await expect(page.getByRole('button', { name: 'Publish listing' })).toBeVisible();
  await expect(notBooked).toHaveCount(0);

  await publishFromReview(page, draftId);
  await expect(notBooked).toContainText(name);
  await notBooked.screenshot({ path: test.info().outputPath('not-booked-panel.png') });

  await page.reload();
  await expect(notBooked).toContainText(name);

  await notBooked.getByRole('button', { name: `Hold ${name}` }).click();
  await expect(page.getByText('Checkout hold active')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(notBooked).toContainText('Held. Publish again to book.');

  await publishFromReview(page, draftId);
  await expect(notBooked).toHaveCount(0);

  const bookings = await (
    await request.get(`${BACKEND}/api/scheduling/bookings/?resource_id=${resourceId}`, { headers })
  ).json();
  const rows = (bookings.results ?? bookings) as Array<{ resource: number; source_request: number; status: string }>;
  const booked = rows.filter((row) => row.source_request === requestId);
  expect(booked).toHaveLength(1);
  expect(booked[0].status).toBe('confirmed');
});
