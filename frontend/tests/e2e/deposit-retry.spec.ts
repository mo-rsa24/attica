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

// One accepted request on a new draft, with no checkout hold.
async function acceptedRequestWithoutHold(page: Page, request: APIRequestContext) {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  const name = `Retry Artist ${Date.now()}`;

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
  const policiesResponse = await request.get(`${BACKEND}/api/scheduling/resource-policies/`, { headers: artist.headers });
  expect(policiesResponse.ok()).toBeTruthy();
  const policies = await policiesResponse.json();
  const policy = (policies.results ?? policies).find((row: { resource: number }) => row.resource === resource.id);
  const depositPolicy = {
    resource: resource.id, requires_deposit: true, deposit_type: 'fixed_amount',
    deposit_value: '250.00', publish_requires_mock_deposit: true, min_notice_hours: 0,
  };
  if (policy) {
    const updated = await request.patch(`${BACKEND}/api/scheduling/resource-policies/${policy.id}/`, {
      headers: artist.headers, data: depositPolicy,
    });
    expect(updated.ok()).toBeTruthy();
  } else {
    await postOk(request, '/api/scheduling/resource-policies/', artist.headers, depositPolicy);
  }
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
      data: { steps: publishableSteps({ name: `Deposit retry ${name}`, start_date: startAt }) },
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

test('organizer retries a declined mock deposit with an accepted card', async ({ page, request }) => {
  const { draftId, name } = await acceptedRequestWithoutHold(page, request);
  await page.goto(`/listing/${draftId}/review`);
  await publishFromReview(page, draftId);
  await page.getByRole('region', { name: 'Accepted but not booked' })
    .getByRole('button', { name: `Hold ${name}` }).click();
  await expect(page.getByText('Checkout hold active', { exact: true })).toBeVisible();
  await page.getByLabel('Last 4', { exact: true }).fill('0002');
  await page.getByLabel('Expiry month').fill('12');
  const year = String(new Date().getFullYear() + 1);
  await page.getByLabel('Expiry year').fill(year);
  const declined = page.waitForResponse((res) => res.url().includes('/complete-mock-deposit/') && res.request().method() === 'POST');
  await page.getByRole('button', { name: 'Mark mock deposit paid', exact: true }).click();
  expect((await declined).status()).toBe(402);
  await expect(page.getByText('Your card was declined. Try another card.')).toBeVisible();
  await expect(page.getByLabel('Last 4', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Expiry month')).toHaveValue('12');
  await expect(page.getByLabel('Expiry year')).toHaveValue(year);
  await expect(page.getByText('Checkout hold active', { exact: true })).toBeVisible();
  await page.getByLabel('Last 4', { exact: true }).fill('4242');
  await page.getByRole('button', { name: 'Mark mock deposit paid', exact: true }).click();
  await expect(page.getByText('Mock deposit marked as paid', { exact: true })).toBeVisible();
  await expect(page.getByText('Payment tries so far: 2')).toBeVisible();
});
