import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import {
  addSlot, bookingsOf, holdAndPublish, closeLogins, logIn, openRequestCard, requestProvider, shot, startEvent, wake,
} from './twoLogins';

test.afterEach(closeLogins);

const ARTIST = 'E2E Artist';
const PEOPLE = /^Artists and Services/;

test('an artist proposes a price from their own login, and it is on the confirmed booking', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const artist = await logIn(browser, 'e2e-artist');
  const { name, panel, row } = await startEvent(organizer, 2, 'Wednesday', 18, '150', ARTIST, PEOPLE);
  await expect(row).toContainText(/Listed at R\s8\s500/);
  await row.scrollIntoViewIfNeeded();
  await shot(organizer, 'artist-1-listed-price');

  const sent = await requestProvider(organizer, row, ARTIST);
  await addSlot(artist, sent.resource, sent.requested_start_at, sent.requested_end_at);

  const card = await openRequestCard(artist, name);
  await expect(card).toContainText('150 guests');
  await card.getByRole('button', { name: 'Propose different terms' }).click();
  await artist.getByLabel('Rate (ZAR, optional)').fill('6500');
  await shot(artist, 'artist-2-proposes-a-price');
  const countered = artist.waitForResponse((r) => r.url().includes('/counter/'));
  await artist.getByRole('button', { name: 'Send new terms' }).click();
  expect((await countered).status()).toBe(200);

  await wake(organizer);
  await expect(row).toContainText(/Proposes 18:00 to 19:00 for R\s6\s500\./);
  await row.scrollIntoViewIfNeeded();
  await shot(organizer, 'artist-3-organizer-sees-the-price');
  await expect(row).toContainText('New price proposed');
  await row.getByRole('button', { name: `Accept new price, ${ARTIST}` }).click();
  await expect(row).toContainText(/Agreed R\s6\s500/);
  const eventId = await holdAndPublish(organizer, panel, row, 'artist-price', ARTIST);

  const bookings = await bookingsOf(organizer, eventId);
  expect(bookings).toHaveLength(1);
  expect(bookings[0]).toMatchObject({ status: 'confirmed', attendee_count: 150, event: eventId });
  expect(Number(bookings[0].agreed_price)).toBe(6500);

  const artistView = await bookingsOf(artist, eventId);
  expect(Number(artistView[0].agreed_price)).toBe(6500);
  await artist.goto('/provider-dashboard');
  await expect(artist.getByText('Loading your dashboard')).toHaveCount(0);
  await artist.getByRole('tab', { name: /^Bookings/ }).click();
  const booking = artist.getByRole('article').filter({ has: artist.getByRole('heading', { name, exact: true }) });
  await expect(booking).toContainText(/Agreed R\s6\s500(?![\d,.])/);
  await booking.scrollIntoViewIfNeeded();
  await shot(artist, 'artist-4-artist-sees-the-agreed-price');
});

test('an artist who accepts the listed price is booked at that price', async ({ browser }) => {
  test.setTimeout(90_000);
  const organizer = await logIn(browser, E2E_ORGANIZER.username);
  const artist = await logIn(browser, 'e2e-artist');
  const { name, panel, row } = await startEvent(organizer, 4, 'Friday', 18, '90', ARTIST, PEOPLE);

  const sent = await requestProvider(organizer, row, ARTIST);
  await addSlot(artist, sent.resource, sent.requested_start_at, sent.requested_end_at);
  const card = await openRequestCard(artist, name);
  await card.getByRole('button', { name: 'Accept' }).click();
  await expect(artist.locator('div.rounded-2xl').filter({ hasText: name }).getByRole('button', { name: 'Accept' })).toHaveCount(0);

  await wake(organizer);
  await expect(row).toContainText(/Agreed R\s8\s500/);
  const eventId = await holdAndPublish(organizer, panel, row, 'artist-listed', ARTIST);

  const bookings = await bookingsOf(organizer, eventId);
  expect(bookings).toHaveLength(1);
  expect(bookings[0].status).toBe('confirmed');
  expect(Number(bookings[0].agreed_price)).toBe(8500);
});
