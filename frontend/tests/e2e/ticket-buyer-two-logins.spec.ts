import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import { API, closeLogins, headersOf, logIn, shot, startEvent, wake } from './twoLogins';

test.afterEach(closeLogins);

async function publishEvent(organizer: Page, day: number, dayName: string, hour: number, invite = false) {
  const { name, panel } = await startEvent(organizer, day, dayName, hour, '200');
  await panel.getByLabel('Address', { exact: true }).fill('12 Main Road, Sandton');
  await panel.getByLabel('Province').selectOption('Gauteng');
  if (invite) {
    await panel.getByRole('button', { name: /^Tickets/ }).click();
    await panel.getByLabel('Invite-only access').check();
  }
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const answer = organizer.waitForResponse((r) => r.url().endsWith('/publish/'));
  await panel.getByRole('dialog', { name: 'Ready to publish?' }).getByRole('button', { name: 'Publish now' }).click();
  const published = await answer;
  expect(published.status()).toBe(200);
  await expect(panel.getByText('You are editing a live event')).toBeVisible();
  return { name, panel, eventId: (await published.json()).published_event_id as number };
}

test('a buyer finds the event, reserves tickets and the organizer sees the count', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const buyer = await logIn(browser, 'e2e-buyer');
  const { name, panel, eventId } = await publishEvent(organizer, 0, 'Monday', 19);

  await buyer.goto(`/events/${eventId}`);
  const card = buyer.getByRole('complementary', { name: 'Tickets' });
  await expect(card).toContainText(/R\s150/);
  await expect(buyer.getByRole('heading', { name })).toBeVisible();
  await card.getByRole('button', { name: 'One ticket more' }).click();
  await expect(card).toContainText(/Total\s*R\s300/);
  await card.scrollIntoViewIfNeeded();
  await shot(buyer, 'buyer-1-reserve-card');

  const saved = buyer.waitForResponse((r) => r.url().endsWith('/api/tickets/tickets/') && r.request().method() === 'POST');
  await card.getByRole('button', { name: 'Reserve 2 tickets' }).click();
  const response = await saved;
  expect(response.status()).toBe(201);
  const ticket = await response.json();
  expect(ticket).toMatchObject({ event: eventId, quantity: 2, payment_status: 'reserved' });
  await expect(card.getByRole('status')).toContainText('2 tickets reserved. No payment is taken in this version.');
  await shot(buyer, 'buyer-2-reserved');

  await buyer.reload();
  await expect(buyer.getByRole('complementary', { name: 'Tickets' }).getByRole('status')).toContainText('2 tickets reserved');
  await buyer.getByRole('link', { name: 'View my tickets' }).click();
  await expect(buyer).toHaveURL(/\/dashboard\/tickets$/);
  const row = buyer.getByRole('link', { name: new RegExp(name) });
  await expect(row).toContainText('Reserved');
  await expect(row).toContainText('2 tickets');
  await expect(row).toContainText('12 Main Road, Sandton');
  await shot(buyer, 'buyer-3-my-tickets');

  const publicEvent = await (await buyer.request.get(`${API}/events/events/${eventId}/`)).json();
  expect(publicEvent.tickets).toBeUndefined();
  expect(publicEvent.reserved_ticket_count).toBeNull();

  await panel.getByRole('button', { name: /^Tickets/ }).click();
  await wake(organizer);
  await expect(panel.getByText('2 reserved', { exact: true })).toBeVisible();
  await shot(organizer, 'buyer-4-organizer-sees-the-count');
});

test('a buyer cannot go past the limit, and a second reservation adds to the first', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const buyer = await logIn(browser, 'e2e-buyer');
  const { eventId } = await publishEvent(organizer, 1, 'Tuesday', 19);

  await buyer.goto(`/events/${eventId}`);
  const card = buyer.getByRole('complementary', { name: 'Tickets' });
  for (let press = 0; press < 7; press += 1) await card.getByRole('button', { name: 'One ticket more' }).click();
  await card.getByRole('button', { name: 'Reserve 8 tickets' }).click();
  await expect(card.getByRole('status')).toContainText('8 tickets reserved');

  await card.getByRole('button', { name: 'Reserve more' }).click();
  await card.getByRole('button', { name: 'One ticket more' }).click();
  await expect(card.getByRole('button', { name: 'One ticket more' })).toBeDisabled();
  await card.getByRole('button', { name: 'Reserve 2 tickets' }).click();
  await expect(card.getByRole('status')).toContainText('10 tickets reserved');
  await expect(card.getByRole('button', { name: 'Reserve more' })).toHaveCount(0);
});

test('an invite-only event offers no reservation', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const buyer = await logIn(browser, 'e2e-buyer');
  const { eventId } = await publishEvent(organizer, 2, 'Wednesday', 19, true);

  await buyer.goto(`/events/${eventId}`);
  const card = buyer.getByRole('complementary', { name: 'Tickets' });
  await expect(card).toContainText('This event is by invitation');
  await expect(card.getByRole('button', { name: /Reserve/ })).toHaveCount(0);
  const refused = await buyer.request.post(`${API}/tickets/tickets/`, {
    headers: await headersOf(buyer), data: { event: eventId, quantity: 1 },
  });
  expect(refused.status()).toBe(400);
});

test('the event page needs a login, and a login that ends during a visit says so', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const buyer = await logIn(browser, 'e2e-buyer');
  const { eventId } = await publishEvent(organizer, 4, 'Friday', 19);

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(`/events/${eventId}`);
  await expect(visitor).toHaveURL(/\/login$/);
  await visitor.context().close();

  await buyer.route('**/api/tickets/tickets/', (route) => (
    route.request().method() === 'POST'
      ? route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"Given token not valid for any token type"}' })
      : route.continue()
  ));
  await buyer.goto(`/events/${eventId}`);
  const card = buyer.getByRole('complementary', { name: 'Tickets' });
  await card.getByRole('button', { name: 'Reserve a ticket' }).click();
  await expect(card.getByRole('alert')).toHaveText('Your login has ended. Refresh the page to log in again.');
});

test('a missing event reaches the not-found page', async ({ browser }) => {
  const buyer = await logIn(browser, 'e2e-buyer');
  await buyer.goto('/events/99999999');
  await expect(buyer.getByText('Event Not Found')).toBeVisible();
});

test('My tickets shows its empty and error states', async ({ browser }) => {
  const buyer = await logIn(browser, 'e2e-buyer');
  let mode = 'error';
  await buyer.route('**/api/tickets/tickets/', (route) => (
    mode === 'error'
      ? route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
      : route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  ));
  await buyer.goto('/dashboard/tickets');
  await expect(buyer.getByRole('alert')).toContainText('Your tickets could not be loaded.');
  mode = 'empty';
  await buyer.getByRole('button', { name: 'Try again' }).click();
  await expect(buyer.getByRole('heading', { name: 'No tickets yet' })).toBeVisible();
});

test('a phone buyer can reserve and read My tickets', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const buyer = await logIn(browser, 'e2e-buyer');
  const { name, eventId } = await publishEvent(organizer, 3, 'Thursday', 19);
  await buyer.setViewportSize({ width: 390, height: 844 });
  await buyer.goto(`/events/${eventId}`);
  const card = buyer.getByRole('complementary', { name: 'Tickets' });
  await card.getByRole('button', { name: 'Reserve a ticket' }).click();
  await expect(card.getByRole('status')).toContainText('1 ticket reserved');
  await card.scrollIntoViewIfNeeded();
  await shot(buyer, 'buyer-5-phone-reserved');
  await buyer.goto('/dashboard/tickets');
  await expect(buyer.getByRole('link', { name: new RegExp(name) })).toContainText('1 ticket');
  expect(await buyer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await shot(buyer, 'buyer-6-phone-my-tickets');
});
