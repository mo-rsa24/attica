import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import {
  VENUE, addSlot, closeLogins, logIn, newSession, openRequestCard, requestProvider, shot, startEvent, wake,
} from './twoLogins';

test.afterEach(closeLogins);

const ARTIST = 'E2E Artist';
const CATERER = 'E2E Caterer';
const PASSWORD = 'NewOrganizerPass!23';
const SETTINGS = process.env.E2E_DB_CHECK_SETTINGS;
const IMPORT_PATH = process.env.E2E_DB_CHECK_PATH;
const PYTHON = process.env.E2E_PYTHON || '/home/molef/lobola/bin/python';

type Rows = {
  event: { id: number; name: string; organizer: string; status: string; is_draft: boolean };
  bookings: { type: string; provider: string; status: string; guests: number; price: string | null }[];
  tickets: { buyer: string; quantity: number; payment_status: string }[];
};

function databaseRows(eventId: number): Rows {
  const output = execFileSync(PYTHON, ['manage.py', 'whole_event_check', String(eventId)], {
    cwd: path.resolve(process.cwd(), '../backend/main'),
    env: { ...process.env, DJANGO_SETTINGS_MODULE: SETTINGS, PYTHONPATH: `${IMPORT_PATH}:.`, SENTRY_DSN: '' },
    encoding: 'utf8',
  });
  return JSON.parse(output.trim().split('\n').pop() as string);
}

test('one new organizer runs a whole event with all five parties', async ({ browser }) => {
  test.skip(!SETTINGS || !IMPORT_PATH, 'Needs E2E_DB_CHECK_SETTINGS and E2E_DB_CHECK_PATH, so the check reads the copy the app runs on');
  test.setTimeout(240_000);

  const username = `e2e-whole-event-${Date.now()}`;
  const organizer = await newSession(browser);
  await organizer.goto('/register');
  await organizer.getByLabel('Username').fill(username);
  await organizer.getByLabel('Email').fill(`${username}@attica.test`);
  await organizer.getByLabel('Password').fill(PASSWORD);
  await organizer.getByRole('button', { name: /Event Organizer/ }).click();
  const signUp = organizer.waitForResponse((r) => r.url().endsWith('/api/accounts/register/'));
  await organizer.getByRole('button', { name: 'Create account' }).click();
  expect((await signUp).status()).toBe(201);
  await expect(organizer).toHaveURL(/\/onboarding$/);
  await organizer.getByPlaceholder('Your first name').fill('Naledi');
  await organizer.getByPlaceholder('Your last name').fill('Mokoena');
  await organizer.getByRole('button', { name: /Next|Finish/ }).click();
  const finish = organizer.getByRole('button', { name: 'Finish' });
  await expect(finish.or(organizer.getByText("You're all set!")).first()).toBeVisible();
  if (await finish.isVisible()) await finish.click();
  await organizer.getByRole('link', { name: 'Create your first event' }).click();
  await expect(organizer).toHaveURL(/\/events\/new$/);

  // A far week keeps the providers free when this test runs again on the same database copy.
  const weeksAhead = 30 + (Math.floor(Date.now() / 60_000) % 50);
  const { name, panel, row: venueRow } = await startEvent(
    organizer, 5, 'Saturday', 18, '200', VENUE, /^Where/, { label: 'Whole event', weeksAhead },
  );
  const artistRow = panel.locator(`[data-provider="${ARTIST}"]`);
  const catererRow = panel.locator(`[data-provider="${CATERER}"]`);
  const venueRequest = await requestProvider(organizer, venueRow, VENUE);
  await panel.getByRole('button', { name: /^Artists and Services/ }).click();
  const artistRequest = await requestProvider(organizer, artistRow, ARTIST);
  await panel.getByRole('tab', { name: 'Services', exact: true }).click();
  const catererRequest = await requestProvider(organizer, catererRow, CATERER);
  await shot(organizer, 'whole-1-organizer-asked-all-three');

  for (const [login, sent] of [
    ['e2e-venue', venueRequest], ['e2e-artist', artistRequest], ['e2e-service', catererRequest],
  ] as const) {
    const provider = await logIn(browser, login);
    await addSlot(provider, sent.resource, sent.requested_start_at, sent.requested_end_at);
    const card = await openRequestCard(provider, name);
    await expect(card).toContainText('200 guests');
    await card.getByRole('button', { name: 'Accept' }).click();
    await expect(provider.getByRole('article').filter({ has: provider.getByRole('heading', { name, exact: true }) }).getByRole('button', { name: 'Accept' })).toHaveCount(0);
    await provider.context().close();
  }

  await wake(organizer);
  await expect(catererRow).toContainText('Accepted, hold needed');
  await panel.getByRole('button', { name: 'Hold all 3' }).first().click();
  await expect(catererRow).toContainText('Slot held');
  await panel.getByRole('tab', { name: 'Artists', exact: true }).click();
  await expect(artistRow).toContainText('Slot held');

  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  for (const provider of [VENUE, ARTIST, CATERER]) {
    await expect(review.locator(`[data-review-provider="${provider}"]`)).toContainText('Becomes a booking');
  }
  const answer = organizer.waitForResponse((r) => r.url().endsWith('/publish/'));
  await review.getByRole('button', { name: 'Publish now' }).click();
  const published = await answer;
  expect(published.status()).toBe(200);
  const eventId = (await published.json()).published_event_id as number;
  await expect(organizer.getByRole('button', {
    name: new RegExp(`${name}, published.*Venue: Booked\\. Artist: Booked\\. Services: Booked`),
  })).toBeVisible();
  await shot(organizer, 'whole-2-event-published-with-all-three');

  const buyer = await logIn(browser, 'e2e-buyer');
  await buyer.goto('/events');
  await buyer.getByLabel('Search events', { exact: true }).fill(name);
  await buyer.getByRole('link', { name: new RegExp(name) }).click();
  await expect(buyer).toHaveURL(new RegExp(`/events/${eventId}$`));
  const card = buyer.getByRole('complementary', { name: 'Tickets' });
  const reserved = buyer.waitForResponse((r) => r.url().endsWith('/api/tickets/tickets/') && r.request().method() === 'POST');
  await card.getByRole('button', { name: 'Reserve a ticket' }).click();
  expect((await reserved).status()).toBe(201);
  await expect(card.getByRole('status')).toContainText('1 ticket reserved');
  await shot(buyer, 'whole-3-buyer-reserved');
  await buyer.getByRole('link', { name: 'View my tickets' }).click();
  await expect(buyer.getByRole('link', { name: new RegExp(name) })).toContainText('1 ticket');
  await shot(buyer, 'whole-4-buyer-my-tickets');

  await panel.getByRole('button', { name: /^Tickets/ }).click();
  await wake(organizer);
  await expect(panel.getByText('1 reserved', { exact: true })).toBeVisible();
  await shot(organizer, 'whole-5-organizer-sees-one-reserved');

  const rows = databaseRows(eventId);
  expect(rows.event).toMatchObject({ id: eventId, name, organizer: username, status: 'published', is_draft: false });
  expect(rows.bookings.map((booking) => booking.type).sort()).toEqual(['artist', 'vendor', 'venue']);
  expect(rows.bookings.map((booking) => booking.provider).sort()).toEqual([ARTIST, CATERER, VENUE].sort());
  expect(rows.bookings.every((booking) => booking.status === 'confirmed' && booking.guests === 200)).toBe(true);
  expect(Number(rows.bookings.find((booking) => booking.provider === ARTIST)?.price)).toBe(8500);
  expect(Number(rows.bookings.find((booking) => booking.provider === CATERER)?.price)).toBe(4200);
  expect(rows.tickets).toEqual([{ buyer: 'e2e-buyer', quantity: 1, payment_status: 'reserved' }]);
  console.log(`Database check: 1 event, ${rows.bookings.length} bookings, ${rows.tickets.length} reserved ticket`);
  console.log(JSON.stringify(rows));
});
