import { test, expect, type Browser, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const API = 'http://127.0.0.1:8000/api';
const VENUE = 'E2E Venue Hall';
const SHOT_DIR = process.env.VENUE_SHOT_DIR;

const shot = async (page: Page, name: string) => {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
};

async function logIn(browser: Browser, username: string) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  return page;
}

async function headersOf(page: Page) {
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access);
  return { Authorization: `Bearer ${token}` };
}

async function startEvent(page: Page, day: number, dayName: string, hour: number, guests: string) {
  await page.goto('/events/new');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Next week' }).click();
  for (let week = 0; week < 80; week += 1) {
    const covered = await page.locator(`[data-slot="${day}-${hour}"]`).evaluate((slot) => {
      const box = slot.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) !== slot;
    });
    if (!covered) break;
    await page.getByRole('button', { name: 'Next week' }).click();
  }
  await page.getByRole('button', { name: `Add an event on ${dayName} at ${hour}:00` }).click();
  const popover = page.getByRole('dialog', { name: /New event/ });
  const name = `Two logins ${dayName} ${Date.now()}`;
  await popover.getByLabel('Event name').fill(name);
  await popover.getByLabel('Expected guests').fill(guests);
  await shot(page, `${dayName.toLowerCase()}-1-slot-and-popover`);
  await popover.getByRole('button', { name: 'Continue' }).click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await panel.getByLabel('Description').fill('Booked across two logins.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  return { name, panel, row: panel.locator(`[data-provider="${VENUE}"]`) };
}

async function requestVenue(page: Page, row: ReturnType<Page['locator']>) {
  const created = page.waitForResponse((r) => r.url().endsWith('/api/scheduling/requests/create/'));
  await row.getByRole('button', { name: `Request, ${VENUE}` }).click();
  const answer = await created;
  expect(answer.status()).toBe(201);
  await expect(row).toContainText('Waiting for reply');
  return answer.json();
}

async function addSlot(manager: Page, resource: number, start: string, end: string) {
  const response = await manager.request.post(`${API}/scheduling/availability-slots/`, {
    headers: await headersOf(manager),
    data: { resource, start_at: start, end_at: end, capacity_total: 1, is_bookable: true },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).id as number;
}

async function reservedOn(manager: Page, slotId: number) {
  const response = await manager.request.get(`${API}/scheduling/availability-slots/${slotId}/`, {
    headers: await headersOf(manager),
  });
  return (await response.json()).capacity_reserved as number;
}

async function openRequestCard(manager: Page, eventName: string) {
  await manager.goto('/provider-dashboard');
  const card = manager.locator('div.rounded-2xl').filter({ hasText: eventName }).filter({
    has: manager.getByRole('button', { name: 'Accept' }),
  }).last();
  await expect(card).toBeVisible();
  return card;
}

async function holdAndPublish(page: Page, panel: ReturnType<Page['getByRole']>, row: ReturnType<Page['locator']>, label: string) {
  await row.getByRole('button', { name: `Hold slot, ${VENUE}` }).click();
  await expect(row).toContainText('Slot held');
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  await expect(review.locator(`[data-review-provider="${VENUE}"]`)).toContainText('Becomes a booking');
  await shot(page, `${label}-4-review`);
  const answer = page.waitForResponse((r) => r.url().endsWith('/publish/'));
  await review.getByRole('button', { name: 'Publish now' }).click();
  const published = await answer;
  expect(published.status()).toBe(200);
  await expect(row).toContainText('Booked');
  await row.scrollIntoViewIfNeeded();
  await shot(page, `${label}-5-booked`);
  return (await published.json()).published_event_id as number;
}

async function bookingsOf(page: Page, eventId: number) {
  const response = await page.request.get(`${API}/scheduling/bookings/?event=${eventId}`, {
    headers: await headersOf(page),
  });
  const body = await response.json();
  return (Array.isArray(body) ? body : body.results) as {
    id: number; status: string; attendee_count: number; event: number; start_at: string; end_at: string;
  }[];
}

const wake = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));

test('an organizer requests a venue for 200 guests and its manager accepts from their own login', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const manager = await logIn(browser, 'e2e-venue');
  const { name, panel, row } = await startEvent(organizer, 1, 'Tuesday', 18, '200');

  const sent = await requestVenue(organizer, row);
  await shot(organizer, 'tuesday-2-requested');
  const slotId = await addSlot(manager, sent.resource, sent.requested_start_at, sent.requested_end_at);

  const card = await openRequestCard(manager, name);
  await expect(card).toContainText('200 guests');
  await shot(manager, 'tuesday-3-manager-sees-the-request');
  await card.getByRole('button', { name: 'Accept' }).click();
  await expect(manager.locator('div.rounded-2xl').filter({ hasText: name }).getByRole('button', { name: 'Accept' })).toHaveCount(0);

  await wake(organizer);
  await expect(row).toContainText('Accepted, hold needed');
  const eventId = await holdAndPublish(organizer, panel, row, 'tuesday');

  const bookings = await bookingsOf(organizer, eventId);
  expect(bookings).toHaveLength(1);
  expect(bookings[0]).toMatchObject({ status: 'confirmed', attendee_count: 200, event: eventId });
  expect(new Date(bookings[0].start_at).getTime()).toBe(new Date(sent.requested_start_at).getTime());
  expect(await reservedOn(manager, slotId), 'a booking of 200 guests uses 1 unit of capacity').toBe(1);

  const managerView = await bookingsOf(manager, eventId);
  expect(managerView.map((booking) => booking.id)).toEqual([bookings[0].id]);
  await manager.goto('/provider-dashboard');
  await expect(manager.getByText('Loading your dashboard')).toHaveCount(0);
  await manager.getByRole('button', { name: /^Bookings/ }).click();
  await expect(manager.getByRole('link', { name: new RegExp(name) })).toBeVisible();
  await shot(manager, 'tuesday-6-manager-sees-the-booking');
});

test('a new time the manager proposes is the time that gets booked', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const manager = await logIn(browser, 'e2e-venue');
  const { name, panel, row } = await startEvent(organizer, 3, 'Thursday', 18, '200');

  const sent = await requestVenue(organizer, row);
  const askedSlot = await addSlot(manager, sent.resource, sent.requested_start_at, sent.requested_end_at);

  const card = await openRequestCard(manager, name);
  await card.getByRole('button', { name: 'Propose different terms' }).click();
  const start = manager.locator('input[type="datetime-local"]').first();
  const end = manager.locator('input[type="datetime-local"]').nth(1);
  const day = (await start.inputValue()).slice(0, 10);
  // Before the calendar's first hour, so no other test's event can share this window.
  await start.fill(`${day}T07:00`);
  await end.fill(`${day}T09:00`);
  await manager.getByPlaceholder('e.g. 5000').fill('6500');
  await shot(manager, 'thursday-3-manager-proposes-a-new-time');
  const countered = manager.waitForResponse((r) => r.url().includes('/counter/'));
  await manager.getByRole('button', { name: 'Send Counter' }).click();
  expect((await countered).status()).toBe(200);
  const newStart = await manager.evaluate((local) => new Date(local).toISOString(), `${day}T07:00`);
  const newEnd = await manager.evaluate((local) => new Date(local).toISOString(), `${day}T09:00`);
  const newSlot = await addSlot(manager, sent.resource, newStart, newEnd);

  await wake(organizer);
  await expect(row).toContainText(/Proposes 07:00 to 09:00 for R\s6\s500\./);
  await row.scrollIntoViewIfNeeded();
  await shot(organizer, 'thursday-4-new-time-shown');
  await row.getByRole('button', { name: `Accept new time, ${VENUE}` }).click();
  await expect(row).toContainText(/Agreed 07:00 to 09:00 for R\s6\s500/);
  const eventId = await holdAndPublish(organizer, panel, row, 'thursday');

  const bookings = await bookingsOf(organizer, eventId);
  expect(bookings).toHaveLength(1);
  expect(new Date(bookings[0].start_at).toISOString()).toBe(newStart);
  expect(new Date(bookings[0].end_at).toISOString()).toBe(newEnd);
  expect(bookings[0].attendee_count).toBe(200);
  expect(await reservedOn(manager, newSlot)).toBe(1);
  expect(await reservedOn(manager, askedSlot), 'the time the provider declined stays free').toBe(0);
});
