import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

export const API = 'http://127.0.0.1:8000/api';
export const VENUE = 'E2E Venue Hall';
const SHOT_DIR = process.env.TWO_LOGIN_SHOT_DIR;

export const shot = async (page: Page, name: string) => {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png` });
};

const openLogins = new Set<BrowserContext>();

/** Each login's page keeps polling, so a test closes its logins when it ends. */
export async function closeLogins() {
  await Promise.all([...openLogins].map((context) => context.close()));
  openLogins.clear();
}

export async function newSession(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  openLogins.add(context);
  return context.newPage();
}

export async function logIn(browser: Browser, username: string) {
  const page = await newSession(browser);
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  return page;
}

export async function headersOf(page: Page) {
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access);
  return { Authorization: `Bearer ${token}` };
}

export async function startEvent(
  page: Page, day: number, dayName: string, hour: number, guests: string,
  provider = VENUE, section: RegExp = /^Where/,
  { label = 'Two logins', weeksAhead = 1 }: { label?: string; weeksAhead?: number } = {},
) {
  await page.goto('/events/new');
  await page.waitForLoadState('networkidle');
  for (let week = 0; week < weeksAhead; week += 1) await page.getByRole('button', { name: 'Next week' }).click();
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
  const name = `${label} ${dayName} ${Date.now()}`;
  await popover.getByLabel('Event name').fill(name);
  await popover.getByLabel('Expected guests').fill(guests);
  await shot(page, `${dayName.toLowerCase()}-1-slot-and-popover`);
  await popover.getByRole('button', { name: 'Continue' }).click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await panel.getByLabel('Description').fill('Booked across two logins.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  if (section.source !== '^Where') {
    await panel.getByLabel('Address', { exact: true }).fill('12 Main Road, Sandton');
    await panel.getByLabel('Province').selectOption('Gauteng');
    await panel.getByRole('button', { name: section }).click();
  }
  return { name, panel, row: panel.locator(`[data-provider="${provider}"]`) };
}

export async function requestProvider(page: Page, row: ReturnType<Page['locator']>, provider = VENUE) {
  const created = page.waitForResponse((r) => r.url().endsWith('/api/scheduling/requests/create/'));
  await row.getByRole('button', { name: `Request, ${provider}` }).click();
  const answer = await created;
  expect(answer.status()).toBe(201);
  await expect(row).toContainText('Waiting for reply');
  return answer.json();
}

export async function addSlot(manager: Page, resource: number, start: string, end: string) {
  const response = await manager.request.post(`${API}/scheduling/availability-slots/`, {
    headers: await headersOf(manager),
    data: { resource, start_at: start, end_at: end, capacity_total: 1, is_bookable: true },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).id as number;
}

export async function reservedOn(manager: Page, slotId: number) {
  const response = await manager.request.get(`${API}/scheduling/availability-slots/${slotId}/`, {
    headers: await headersOf(manager),
  });
  return (await response.json()).capacity_reserved as number;
}

export async function openRequestCard(manager: Page, eventName: string) {
  await manager.goto('/provider-dashboard');
  const card = manager.getByRole('article').filter({ has: manager.getByRole('heading', { name: eventName, exact: true }) }).filter({
    has: manager.getByRole('button', { name: 'Accept' }),
  }).last();
  await expect(card).toBeVisible();
  return card;
}

export async function holdAndPublish(
  page: Page, panel: ReturnType<Page['getByRole']>, row: ReturnType<Page['locator']>, label: string, provider = VENUE,
) {
  await row.getByRole('button', { name: `Hold slot, ${provider}` }).click();
  await expect(row).toContainText('Slot held');
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  await expect(review.locator(`[data-review-provider="${provider}"]`)).toContainText('Becomes a booking');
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

export async function bookingsOf(page: Page, eventId: number) {
  const response = await page.request.get(`${API}/scheduling/bookings/?event=${eventId}`, {
    headers: await headersOf(page),
  });
  const body = await response.json();
  return (Array.isArray(body) ? body : body.results) as {
    id: number; status: string; attendee_count: number; event: number; start_at: string; end_at: string;
    agreed_price: string | null;
  }[];
}

export const wake = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));
