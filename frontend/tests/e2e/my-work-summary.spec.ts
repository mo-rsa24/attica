import { test, expect, type APIRequestContext } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import { publishableSteps } from './publishable';

/*
 * My work against the real API, with no mocked route: the summary values on screen are the
 * ones /api/events/my-events/ returns as guest_count, scheduled_end_at and reserved_ticket_count,
 * and Continue editing opens the same draft in the create workspace. Needs the backend on :8000,
 * seed_e2e run, and the backend's summary fields in place. It writes synthetic drafts, one
 * published event and one ticket reservation to the local development database only.
 */

const BACKEND = 'http://127.0.0.1:8000';
const DAY_MS = 24 * 60 * 60 * 1000;
const TICKETS = {
  base_price: 150, currency: 'ZAR', max_tickets_per_buyer: 10, refund_policy: 'full',
  custom_policy: null, is_seated: false, is_age_restricted: false, access_type: 'public',
};

async function login(request: APIRequestContext, username: string) {
  const res = await request.post(`${BACKEND}/api/accounts/login/`, { data: { username, password: E2E_ORGANIZER.password } });
  expect(res.ok(), `login ${username}`).toBeTruthy();
  const tokens = await res.json();
  return { tokens, headers: { Authorization: `Bearer ${tokens.access}` } };
}

async function send(request: APIRequestContext, method: 'post' | 'patch', path: string, headers: Record<string, string>, data: unknown) {
  const res = await request[method](`${BACKEND}${path}`, { headers, data });
  expect(res.ok(), `${method.toUpperCase()} ${path}: ${await res.text()}`).toBeTruthy();
  return res.json();
}

/** A Johannesburg evening some days out, 18:00 to 22:00, as UTC moments. */
function evening(daysAhead: number) {
  const day = new Date(Date.now() + 2 * 60 * 60 * 1000 + daysAhead * DAY_MS);
  const at = (hour: number) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour - 2)).toISOString();
  return { start: at(18), end: at(22) };
}

test.use({ timezoneId: 'Africa/Johannesburg' });

test('My work shows the summary API\'s own guest count, end and reserved tickets, and resumes the draft in the workspace', async ({ page, request }) => {
  test.setTimeout(90_000);
  const organizer = await login(request, E2E_ORGANIZER.username);
  const buyer = await login(request, 'e2e-buyer');
  const stamp = Date.now();

  // An unpublished draft with 64 guests, and a published one with 90 guests and 3 tickets reserved.
  const draftWhen = evening(40);
  const draft = await send(request, 'post', '/api/events/event-drafts/', organizer.headers, {});
  await send(request, 'patch', `/api/events/event-drafts/${draft.id}/`, organizer.headers, {
    current_step: 'step2',
    data: { steps: { step1: { name: `Summary Draft ${stamp}`, guest_count: 64, start_date: draftWhen.start, start_time: draftWhen.start, end_date: draftWhen.end, end_time: '22:00' }, step5: TICKETS } },
  });

  const liveWhen = evening(41);
  const live = await send(request, 'post', '/api/events/event-drafts/', organizer.headers, {});
  await send(request, 'patch', `/api/events/event-drafts/${live.id}/`, organizer.headers, {
    current_step: 'review',
    data: { steps: { ...publishableSteps({ name: `Summary Live ${stamp}`, start_date: liveWhen.start, start_time: liveWhen.start, end_date: liveWhen.end, end_time: '22:00', guest_count: 90 }), step5: TICKETS } },
  });
  const eventId = (await send(request, 'post', `/api/events/event-drafts/${live.id}/publish/`, organizer.headers, {})).published_event_id;
  await send(request, 'post', '/api/tickets/tickets/', buyer.headers, { event: eventId, quantity: 3 });

  // The API contract the screen reads.
  const summary = await (await request.get(`${BACKEND}/api/events/my-events/`, { headers: organizer.headers })).json();
  const draftRow = summary.drafts.find((row: { id: number }) => row.id === draft.id);
  const eventRow = summary.published.find((row: { id: number }) => row.id === eventId);
  expect(draftRow).toMatchObject({ guest_count: 64, reserved_ticket_count: null });
  expect(new Date(draftRow.scheduled_end_at).toISOString()).toBe(draftWhen.end);
  expect(eventRow).toMatchObject({ guest_count: 90 });
  expect(eventRow.scheduled_end_at).toEqual(expect.any(String));
  expect(new Date(eventRow.scheduled_end_at).toISOString()).toBe(liveWhen.end);
  const detail = await (await request.get(`${BACKEND}/api/events/events/${eventId}/`, { headers: organizer.headers })).json();
  expect(eventRow.reserved_ticket_count).toBe(detail.reserved_ticket_count);
  expect(eventRow.reserved_ticket_count).toBe(3);

  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
    localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
  }, organizer.tokens);
  await page.setViewportSize({ width: 1280, height: 800 });
  const details = page.getByRole('complementary', { name: 'Event details' });

  await page.goto(`/my-events?event=event-${eventId}`);
  await expect(details).toContainText(`Summary Live ${stamp}`);
  await expect(details).toContainText(/18:00 to 22:00, 90 guests, 3 tickets reserved/);
  await expect(details.getByRole('link', { name: 'Open event page' })).toHaveAttribute('href', `/events/${eventId}`);

  await page.goto(`/my-events?event=draft-${draft.id}`);
  await expect(details).toContainText(`Summary Draft ${stamp}`);
  await expect(details).toContainText(/18:00 to 22:00, 64 guests/);
  await expect(details).not.toContainText('reserved');

  // Its saved step is a retired wizard step; Continue editing still opens this exact draft.
  await details.getByRole('link', { name: 'Continue editing' }).click();
  await expect(page).toHaveURL(new RegExp(`/events/new\\?draft=${draft.id}$`));
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await expect(panel.getByLabel('Event name')).toHaveValue(`Summary Draft ${stamp}`);
  await expect(page.locator(`[data-block="${draft.id}"]`)).toHaveClass(/ring-2/);
  await expect(panel.getByRole('button', { name: 'Run of show' })).toBeVisible();
});
