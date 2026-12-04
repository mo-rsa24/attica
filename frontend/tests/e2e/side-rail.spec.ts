/**
 * The desktop side rail: each role's links, the account menu, keyboard use and the
 * change to today's phone bars at 860 and 861 px.
 */
import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const SHARED = [['Explore', '/'], ['Events', '/events'], ['Services', '/services']];
const ARTISTS = [['Browse Artists', '/artists'], ['Tours', '/tours']];
const PROVIDER = [['My Dashboard', '/provider-dashboard'], ['Availability', '/provider-availability'], ['Calendar', '/scheduling'], ['Messages', '/dm']];

const ROLES = [
  {
    username: 'e2e-organizer', label: 'Organizer', create: ['Create event', '/events/new'],
    work: [['My Events', '/my-events'], ['My Bookings', '/my-events?tab=bookings'], ['Calendar', '/scheduling'], ['Messages', '/dm']],
  },
  { username: 'e2e-artist', label: 'Artist', create: ['Create tour guide', '/create/artist'], work: [['My Bookings', '/my-events'], ...PROVIDER] },
  { username: 'e2e-service', label: 'Service provider', create: ['Create offering', '/create/service'], work: [['My Offering', '/my-events'], ...PROVIDER] },
  { username: 'e2e-venue', label: 'Venue manager', create: ['Provide new venue', '/create/venue'], work: [['My Venues', '/my-events'], ...PROVIDER] },
  { username: 'e2e-buyer', label: 'Ticket buyer', create: null, work: [['My Tickets', '/dashboard/tickets'], ['Calendar', '/scheduling'], ['Messages', '/dm']] },
] as const;

const rail = (page: Page) => page.locator('nav.side-rail');
const account = (page: Page) => rail(page).getByRole('button', { name: /^Your account/ });

async function logIn(page: Page, username: string) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'My work' })).toBeVisible();
}

async function open(page: Page, name: string) {
  const row = rail(page).getByRole('button', { name, exact: true });
  if (await row.getAttribute('aria-expanded') === 'false') await row.click();
}

test.use({ viewport: { width: 1440, height: 900 } });

for (const role of ROLES) {
  test(`the rail shows the ${role.label} links`, async ({ page }) => {
    await logIn(page, role.username);
    await open(page, 'Artists');
    await open(page, 'My work');

    for (const [label, route] of [...SHARED, ...ARTISTS, ...role.work]) {
      // A role may repeat a word, so each link is matched by name and address.
      await expect(rail(page).locator(`a[href="${route}"]`).getByText(label, { exact: true })).toBeVisible();
    }
    const links = await rail(page).locator('[data-rail-links] a').count();
    expect(links, 'no link beyond the ones listed').toBe(SHARED.length + ARTISTS.length + role.work.length);

    if (role.create) {
      await expect(rail(page).getByRole('link', { name: role.create[0], exact: true })).toHaveAttribute('href', role.create[1]);
    } else {
      await expect(rail(page).getByRole('link', { name: /Create|Provide/ })).toHaveCount(0);
    }

    await expect(account(page)).toHaveAccessibleName(`Your account, ${role.label}`);
    await account(page).click();
    const menu = rail(page).getByRole('menu', { name: 'Your account' });
    await expect(menu.getByText(`Signed in as ${role.label}`)).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Log out' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Scheduling Ops' })).toHaveCount(0);
    await expect(menu.getByRole('menuitemradio')).toHaveCount(0);
    expect((await menu.boundingBox())!.width).toBe(216);
  });
}

test('the account menu offers a role switch and Scheduling Ops to the people who have them', async ({ page }) => {
  await page.route('**/api/accounts/me/**', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, is_staff: true, roles: ['EVENT_ORGANIZER', 'ARTIST'] } });
  });
  await logIn(page, E2E_ORGANIZER.username);
  await account(page).click();
  await expect(rail(page).getByRole('menuitemradio', { name: /Organizer/ })).toHaveAttribute('aria-checked', 'true');
  await expect(rail(page).getByRole('menuitem', { name: 'Scheduling Ops' })).toBeVisible();
  await rail(page).getByRole('menuitemradio', { name: 'Artist', exact: true }).click();
  await expect(account(page)).toHaveAccessibleName('Your account, Artist');
  await expect(rail(page).getByRole('link', { name: 'Create tour guide' })).toBeVisible();
});

test('rows open on their own pages and the current link is marked', async ({ page }) => {
  await logIn(page, E2E_ORGANIZER.username);
  const work = rail(page).getByRole('button', { name: 'My work', exact: true });
  const artists = rail(page).getByRole('button', { name: 'Artists', exact: true });
  await expect(work).toHaveAttribute('aria-expanded', 'false');
  await expect(artists).toHaveAttribute('aria-expanded', 'false');

  await page.goto('/tours');
  await expect(artists).toHaveAttribute('aria-expanded', 'true');
  await expect(rail(page).locator('a[aria-current="page"]')).toHaveText('Tours');

  await page.goto('/my-events?tab=bookings');
  await expect(work).toHaveAttribute('aria-expanded', 'true');
  await expect(rail(page).locator('a[aria-current="page"]')).toHaveText('My Bookings');
  await expect(page.getByRole('tab', { name: /^Bookings/ })).toHaveAttribute('aria-selected', 'true');

  await rail(page).getByRole('link', { name: 'My Events', exact: true }).click();
  await expect(rail(page).locator('a[aria-current="page"]')).toHaveText('My Events');
});

test('the rail, search and account menu work from the keyboard', async ({ page }) => {
  await logIn(page, E2E_ORGANIZER.username);
  const home = rail(page).getByRole('link', { name: 'Attica home' });
  await home.focus();
  for (const name of ['Create event', 'Explore', 'Events', 'Services', 'Artists']) {
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText(name);
  }
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toHaveText('Browse Artists');

  await account(page).focus();
  await page.keyboard.press('Enter');
  await expect(rail(page).getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(rail(page).getByRole('menu')).toHaveCount(0);
  await expect(account(page)).toBeFocused();

  const search = page.getByRole('searchbox', { name: 'Search artists and events' });
  await page.keyboard.press('Control+k');
  await expect(search).toBeFocused();
  await search.fill('jazz night');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=jazz%20night$/);

  await page.getByRole('button', { name: /^Notifications/ }).click();
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
});

test('the rail gives way to the phone bars at 860 px', async ({ page }) => {
  await page.setViewportSize({ width: 861, height: 900 });
  await logIn(page, E2E_ORGANIZER.username);
  await expect(rail(page)).toBeVisible();
  expect((await rail(page).boundingBox())!.width).toBe(232);
  expect((await page.locator('header.top-strip').boundingBox())!.height).toBe(68);
  await expect(page.getByRole('button', { name: 'More' })).toHaveCount(0);

  await page.setViewportSize({ width: 860, height: 900 });
  await expect(rail(page)).toHaveCount(0);
  await expect(page.locator('header.top-strip')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'More' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'My work' })).toBeVisible();

  await page.setViewportSize({ width: 861, height: 900 });
  await expect(rail(page)).toBeVisible();
});

test('the links scroll and the account button stays on a short window', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 560 });
  await logIn(page, 'e2e-venue');
  await open(page, 'Artists');
  await open(page, 'My work');
  const links = rail(page).locator('[data-rail-links]');
  expect(await links.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  await expect(account(page)).toBeInViewport();
  const last = rail(page).getByRole('link', { name: 'Messages', exact: true });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
});
