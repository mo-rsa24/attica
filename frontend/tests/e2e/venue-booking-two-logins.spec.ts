import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import {
  VENUE, addSlot, bookingsOf, holdAndPublish, closeLogins, logIn, openRequestCard, requestProvider, reservedOn, shot, startEvent, wake,
} from './twoLogins';

test.afterEach(closeLogins);

test('an organizer requests a venue for 200 guests and its manager accepts from their own login', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const manager = await logIn(browser, 'e2e-venue');
  const { name, panel, row } = await startEvent(organizer, 1, 'Tuesday', 18, '200');

  const sent = await requestProvider(organizer, row);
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
  await manager.getByRole('tab', { name: /^Bookings/ }).click();
  await expect(manager.getByRole('article').filter({ has: manager.getByRole('heading', { name, exact: true }) })).toBeVisible();
  await shot(manager, 'tuesday-6-manager-sees-the-booking');
});

test('a new time the manager proposes is the time that gets booked', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const manager = await logIn(browser, 'e2e-venue');
  const { name, panel, row } = await startEvent(organizer, 3, 'Thursday', 18, '200');

  const sent = await requestProvider(organizer, row);
  const askedSlot = await addSlot(manager, sent.resource, sent.requested_start_at, sent.requested_end_at);

  const card = await openRequestCard(manager, name);
  await card.getByRole('button', { name: 'Propose different terms' }).click();
  const start = manager.locator('input[type="datetime-local"]').first();
  const end = manager.locator('input[type="datetime-local"]').nth(1);
  const day = (await start.inputValue()).slice(0, 10);
  // Before the calendar's first hour, so no other test's event can share this window.
  await start.fill(`${day}T07:00`);
  await end.fill(`${day}T09:00`);
  await manager.getByLabel('Rate (ZAR, optional)').fill('6500');
  await shot(manager, 'thursday-3-manager-proposes-a-new-time');
  const countered = manager.waitForResponse((r) => r.url().includes('/counter/'));
  await manager.getByRole('button', { name: 'Send new terms' }).click();
  expect((await countered).status()).toBe(200);
  const newStart = await manager.evaluate((local) => new Date(local).toISOString(), `${day}T07:00`);
  const newEnd = await manager.evaluate((local) => new Date(local).toISOString(), `${day}T09:00`);
  const newSlot = await addSlot(manager, sent.resource, newStart, newEnd);

  await wake(organizer);
  await expect(row).toContainText(/Proposes 07:00 to 09:00 for R\s6\s500\./);
  await row.scrollIntoViewIfNeeded();
  await shot(organizer, 'thursday-4-new-time-shown');
  await row.getByRole('button', { name: `Accept both, ${VENUE}` }).click();
  await panel.getByRole('button', { name: "Keep the event's time" }).click();
  await expect(row).toContainText(/Agreed R\s6\s500, 07:00 to 09:00/);
  const eventId = await holdAndPublish(organizer, panel, row, 'thursday');

  const bookings = await bookingsOf(organizer, eventId);
  expect(bookings).toHaveLength(1);
  expect(new Date(bookings[0].start_at).toISOString()).toBe(newStart);
  expect(new Date(bookings[0].end_at).toISOString()).toBe(newEnd);
  expect(bookings[0].attendee_count).toBe(200);
  expect(await reservedOn(manager, newSlot)).toBe(1);
  expect(await reservedOn(manager, askedSlot), 'the time the provider declined stays free').toBe(0);
});
