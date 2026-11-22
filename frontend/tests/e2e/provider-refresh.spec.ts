import { test, expect, Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const ACTIVE_BOOKING_STATUSES = ['hold', 'confirmed', 'in_progress'];

async function loginThroughForm(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(username);
  await page.getByPlaceholder('Enter your password').fill(password);
  const login = page.waitForResponse((res) => res.url().endsWith('/api/accounts/login/'));
  await page.locator('button[type="submit"]').click();
  expect((await login).status()).toBe(200);
  await expect(page).not.toHaveURL(/\/login$/);
}

async function reloadDashboard(page: Page) {
  await page.goto('/provider-dashboard');
  await expect(page.getByText('Pending requests', { exact: true })).toBeVisible();

  const failedRequests: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().includes('/api/')) {
      const url = new URL(res.url());
      failedRequests.push(`${res.status()} ${url.pathname}${url.search}`);
    }
  });
  await page.reload();
  await expect(page.getByText('Pending requests', { exact: true })).toBeVisible();
  await page.waitForLoadState('networkidle');
  return failedRequests;
}

function cardValue(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('..').locator('p').first();
}

async function providerList(page: Page, path: string) {
  const tokens = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') ?? '{}'));
  const res = await page.request.get(`http://localhost:8000${path}`, {
    headers: { Authorization: `Bearer ${tokens.access}` },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  return (Array.isArray(body) ? body : body.results) as { status: string }[];
}

test.describe('provider dashboard survives a reload', () => {
  for (const username of ['e2e-artist', 'e2e-service', 'e2e-venue']) {
    test(`${username} reloads with no failed request`, async ({ page }) => {
      await loginThroughForm(page, username, E2E_ORGANIZER.password);
      expect(await reloadDashboard(page)).toEqual([]);
    });
  }

  test('a provider who owns a listing sees real requests and bookings after a reload', async ({ page }) => {
    await loginThroughForm(page, 'seed_artist_dj_karabo', 'seed_pass_123!');
    expect(await reloadDashboard(page)).toEqual([]);

    const requests = await providerList(page, '/api/scheduling/requests/?role=provider');
    const bookings = await providerList(page, '/api/scheduling/bookings/?role=provider');
    expect(requests.length).toBeGreaterThan(0);
    expect(bookings.length).toBeGreaterThan(0);

    await expect(page.getByText('Your marketplace profile is not set up yet.')).toHaveCount(0);
    await expect(cardValue(page, 'Total requests')).toHaveText(String(requests.length));
    await expect(cardValue(page, 'Active bookings')).toHaveText(
      String(bookings.filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status)).length),
    );
  });
});
