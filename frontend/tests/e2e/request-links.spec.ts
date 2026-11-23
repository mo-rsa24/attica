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

async function signIn(page: Page, tokens: { access: string; refresh: string }) {
  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, tokens);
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

async function acceptedRequest(request: APIRequestContext) {
  const organizer = await login(request, E2E_ORGANIZER.username);
  const artist = await login(request, 'e2e-artist');
  const name = `Linked Artist ${Date.now()}`;
  const start = new Date(Date.now() + 41 * 24 * 60 * 60 * 1000);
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
    data: { current_step: 'step7', data: { steps: { step1: { name: `Links ${name}`, start_date: startAt } } } },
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
  return { organizer, draftId: draft.id, requestId, name };
}

test.describe('links to a booking request open that request', () => {
  test('the accepted-request notification opens it', async ({ page, request }) => {
    const { organizer, requestId, name } = await acceptedRequest(request);
    const listed = await (await request.get(`${BACKEND}/api/notifications/`, { headers: organizer.headers })).json();
    const rows = (listed.results ?? listed) as Array<{ link_type: string; link_id: number; deep_link: string }>;
    const notice = rows.find((row) => row.link_type === 'booking_request' && row.link_id === requestId);
    expect(notice?.deep_link).toBe(`/booking-request/${requestId}`);

    await signIn(page, organizer.tokens);
    await page.goto(notice!.deep_link);

    await expect(page).toHaveURL(new RegExp(`/booking-request/${requestId}$`));
    await expect(page.getByText(name).first()).toBeVisible();
  });

  for (const linkName of ['the provider name', 'View request']) {
    test(`the Booking Summary link on ${linkName} opens it`, async ({ page, request }) => {
      const { organizer, draftId, requestId, name } = await acceptedRequest(request);
      await signIn(page, organizer.tokens);
      // Step 7 is the one wizard step where the site navigation leaves this button clickable (row F-36).
      await page.goto(`/listing/${draftId}/step7`);

      await page.getByRole('button', { name: 'Open booking summary' }).click();
      const link = page.getByRole('link', { name: linkName === 'View request' ? 'View request' : name, exact: true });
      await link.click();

      await expect(page).toHaveURL(new RegExp(`/booking-request/${requestId}$`));
      await expect(page.getByText(name).first()).toBeVisible();
    });
  }

  test('checkout from the Booking Summary starts its hold without repeating', async ({ page, request }) => {
    const { organizer, draftId } = await acceptedRequest(request);
    let starts = 0;
    page.on('request', (sent) => {
      if (sent.method() === 'POST' && sent.url().includes('/checkout-sessions/start/')) starts += 1;
    });
    await signIn(page, organizer.tokens);
    await page.goto(`/listing/${draftId}/step7`);

    await page.getByRole('button', { name: 'Open booking summary' }).click();
    await page.getByRole('button', { name: 'Checkout this resource only' }).click();
    await expect(page.getByText('Checkout hold active')).toBeVisible();
    const startsWhenHeld = starts;
    await page.waitForTimeout(3000);

    expect(starts).toBe(startsWhenHeld);
    expect(starts).toBeLessThanOrEqual(2);
  });

  test('someone with no access is told so, and no other record with that number opens', async ({ page, request }) => {
    const { requestId, name } = await acceptedRequest(request);
    const buyer = await login(request, 'e2e-buyer');
    const chatLookups: string[] = [];
    page.on('request', (sent) => {
      if (sent.url().includes('/api/chat/bookings/')) chatLookups.push(sent.url());
    });

    await signIn(page, buyer.tokens);
    await page.goto(`/booking-request/${requestId}`);

    await expect(page).toHaveURL(new RegExp(`/booking-request/${requestId}$`));
    await expect(page.getByText('Booking request not found or you do not have permission to view it.')).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);
    expect(chatLookups).toEqual([]);
  });
});
