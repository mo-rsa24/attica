import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import {
  VENUE, addSlot, bookingsOf, closeLogins, logIn, openRequestCard, requestProvider, shot, startEvent, wake,
} from './twoLogins';

test.afterEach(closeLogins);

const ARTIST = 'E2E Artist';
const CATERER = 'E2E Caterer';

test('the event shows its venue, artist and caterer, each accepted from their own login', async ({ browser }) => {
  test.setTimeout(150_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const manager = await logIn(browser, 'e2e-venue');
  const artist = await logIn(browser, 'e2e-artist');
  const caterer = await logIn(browser, 'e2e-service');

  const { name, panel, row: venueRow } = await startEvent(organizer, 5, 'Saturday', 18, '200');
  const venueRequest = await requestProvider(organizer, venueRow, VENUE);
  await panel.getByRole('button', { name: /^Artists and Services/ }).click();
  const artistRow = panel.locator(`[data-provider="${ARTIST}"]`);
  const catererRow = panel.locator(`[data-provider="${CATERER}"]`);
  const artistRequest = await requestProvider(organizer, artistRow, ARTIST);
  await panel.getByRole('tab', { name: 'Services', exact: true }).click();
  await catererRow.scrollIntoViewIfNeeded();
  await shot(organizer, 'cast-1-organizer-requests-the-caterer');
  const catererRequest = await requestProvider(organizer, catererRow, CATERER);
  expect(catererRequest.attendee_count).toBe(200);

  const block = organizer.locator(`[data-block][aria-label^="${name}, "]`);
  await expect(organizer.getByRole('button', {
    name: new RegExp(`${name}.*Venue: Waiting for reply\\. Artist: Waiting for reply\\. Services: Waiting for reply`),
  })).toBeVisible();

  for (const [page, sent] of [[manager, venueRequest], [artist, artistRequest], [caterer, catererRequest]] as const) {
    await addSlot(page, sent.resource, sent.requested_start_at, sent.requested_end_at);
    const card = await openRequestCard(page, name);
    await expect(card).toContainText('200 guests');
    if (page === caterer) await shot(caterer, 'cast-2-caterer-sees-the-request');
    await card.getByRole('button', { name: 'Accept' }).click();
    await expect(page.locator('div.rounded-2xl').filter({ hasText: name }).getByRole('button', { name: 'Accept' })).toHaveCount(0);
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
  await shot(organizer, 'cast-3-review-names-all-three');
  const answer = organizer.waitForResponse((r) => r.url().endsWith('/publish/'));
  await review.getByRole('button', { name: 'Publish now' }).click();
  const published = await answer;
  expect(published.status()).toBe(200);
  const eventId = (await published.json()).published_event_id as number;

  await panel.getByRole('tab', { name: 'Services', exact: true }).click();
  await expect(catererRow).toContainText('Booked');
  await panel.getByRole('tab', { name: 'Artists', exact: true }).click();
  await expect(artistRow).toContainText('Booked');
  await expect(organizer.getByRole('button', {
    name: new RegExp(`${name}, published.*Venue: Booked\\. Artist: Booked\\. Services: Booked`),
  })).toBeVisible();
  await expect(block.locator('[data-party="V"]')).toBeVisible();
  await expect(block.locator('[data-party="S"]')).toHaveText('S');
  await shot(organizer, 'cast-4-event-shows-all-three-booked');

  const bookings = await bookingsOf(organizer, eventId);
  expect(bookings).toHaveLength(3);
  expect(bookings.every((booking) => booking.status === 'confirmed' && booking.attendee_count === 200)).toBe(true);
  expect(bookings.map((booking) => Number(booking.agreed_price)).sort((a, b) => a - b)).toContain(4200);

  await caterer.goto('/provider-dashboard');
  await expect(caterer.getByText('Loading your dashboard')).toHaveCount(0);
  await caterer.getByRole('tab', { name: /^Bookings/ }).click();
  await expect(caterer.getByRole('article').filter({ has: caterer.getByRole('heading', { name, exact: true }) })).toContainText(/Agreed R\s4\s200(?![\d,.])/);
  await shot(caterer, 'cast-5-caterer-sees-the-booking');
});
