import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const SHOT_DIR = process.env.NAV_SHOT_DIR;

const WIDTHS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
];

const PARTIES = [
  {
    username: 'e2e-organizer',
    work: [['My Events', '/my-events'], ['My Bookings', '/my-events?tab=bookings'], ['Calendar', '/scheduling']],
    create: ['Create event', '/events/new'],
  },
  {
    username: 'e2e-artist',
    work: [['My Bookings', '/my-events'], ['My Dashboard', '/provider-dashboard'], ['Availability', '/provider-availability'], ['Calendar', '/scheduling']],
    create: ['Create tour guide', '/create/artist'],
  },
  {
    username: 'e2e-service',
    work: [['My Offering', '/my-events'], ['My Dashboard', '/provider-dashboard'], ['Availability', '/provider-availability'], ['Calendar', '/scheduling']],
    create: ['Create offering', '/create/service'],
  },
  {
    username: 'e2e-venue',
    work: [['My Venues', '/my-events'], ['My Dashboard', '/provider-dashboard'], ['Availability', '/provider-availability'], ['Calendar', '/scheduling']],
    create: ['Provide new venue', '/create/venue'],
  },
  {
    username: 'e2e-buyer',
    work: [['My Tickets', '/dashboard/tickets'], ['Calendar', '/scheduling']],
    create: null,
  },
];

const navbar = (page: Page) => page.locator('nav.navbar-atmosphere');

async function logIn(page: Page, username: string) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(navbar(page).getByRole('button', { name: 'My work' })).toBeVisible();
}

// The desktop rail opens My work in place and keeps it open on its own pages, so
// the row is pressed only while it is closed. The phone bar opens a sheet.
async function openWorkLink(page: Page, screen: string, label: string) {
  const row = navbar(page).getByRole('button', { name: 'My work' });
  if (screen === 'phone' || await row.getAttribute('aria-expanded') === 'false') await row.click();
  const link = screen === 'phone'
    ? page.getByRole('dialog').getByRole('link', { name: label, exact: true })
    : navbar(page).getByRole('link', { name: label, exact: true });
  await link.click();
}

for (const screen of WIDTHS) {
  test(`an organizer reaches create event from home in at most 2 clicks on ${screen.name}`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await logIn(page, E2E_ORGANIZER.username);

    if (SHOT_DIR) {
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-home.png` });
      await navbar(page).getByRole('button', { name: 'My work' }).click();
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-my-work.png` });
      await page.keyboard.press('Escape');
    }

    const create = navbar(page).getByRole('link', { name: 'Create event' }).filter({ visible: true });
    await expect(create, 'the navbar should offer Create event').toHaveCount(1);
    await create.click();

    await expect(page).toHaveURL(/\/events\/new/);
  });

  for (const party of PARTIES) {
    test(`${party.username} reaches every link in their menu on ${screen.name}`, async ({ page }) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
      await logIn(page, party.username);

      for (const [label, route] of party.work) {
        await openWorkLink(page, screen.name, label);
        await expect(page, `${label} should open ${route}`).toHaveURL(new RegExp(`${route.replace('?', '\\?')}$`));
      }

      if (party.create) {
        const [label, route] = party.create;
        await navbar(page).getByRole('link', { name: label }).click();
        await expect(page, `${label} should open ${route}`).toHaveURL(new RegExp(`${route}$`));
      } else {
        await expect(navbar(page).getByRole('link', { name: /Create|Provide/ })).toHaveCount(0);
      }
    });
  }
}

test('the phone bar leaves the wizard buttons clickable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page, E2E_ORGANIZER.username);
  await page.goto('/createEvent');
  await expect(page).toHaveURL(/\/createEvent/);
  await expect(navbar(page).getByRole('button', { name: 'More' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page).toHaveURL(/\/listing\/\d+\/step1/);
  await expect(navbar(page).getByRole('button', { name: 'More' })).toHaveCount(0);
  await page.getByRole('button', { name: /Save & Continue/ }).click({ trial: true });
});
