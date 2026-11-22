import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const SHOT_DIR = process.env.ROLE_SHOT_DIR;

// `loaded` is text each dashboard renders only after its data has loaded successfully.
const PARTIES = [
  { username: 'e2e-organizer', role: 'EVENT_ORGANIZER', path: '/dashboard/organizer', landsOn: /\/dashboard\/organizer$/, loaded: 'Manage your events and provider bookings' },
  { username: 'e2e-artist', role: 'ARTIST', path: '/dashboard/artist', landsOn: /\/provider-dashboard$/, loaded: 'Pending requests' },
  { username: 'e2e-service', role: 'SERVICE_PROVIDER', path: '/dashboard/service', landsOn: /\/provider-dashboard$/, loaded: 'Pending requests' },
  { username: 'e2e-venue', role: 'VENUE_MANAGER', path: '/dashboard/venue', landsOn: /\/provider-dashboard$/, loaded: 'Pending requests' },
  { username: 'e2e-buyer', role: 'TICKET_BUYER', path: '/dashboard/tickets', landsOn: /\/dashboard\/tickets$/, loaded: 'Ticket Buyer Area' },
];

test.describe('each role logs in through the form and reaches its dashboard', () => {
  for (const party of PARTIES) {
    test(party.role, async ({ page }) => {
      const failedRequests: string[] = [];
      page.on('response', (res) => {
        if (res.status() >= 400 && res.url().includes('/api/')) {
          const url = new URL(res.url());
          failedRequests.push(`${res.status()} ${url.pathname}${url.search}`);
        }
      });

      await page.goto('/login');
      await page.getByPlaceholder('Enter your username').fill(party.username);
      await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
      const loginResponse = page.waitForResponse((res) => res.url().endsWith('/api/accounts/login/'));
      await page.locator('button[type="submit"]').click();
      const login = await loginResponse;
      expect(login.status()).toBe(200);
      expect((await login.json()).user.roles).toContain(party.role);
      await expect(page).not.toHaveURL(/\/login$/);

      // Client-side navigation keeps the logged-in user in memory, as clicking a link does.
      await page.evaluate((path) => {
        window.history.pushState({}, '', path);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, party.path);
      await expect(page).toHaveURL(party.landsOn);

      const dashboardLoaded = page.getByText(party.loaded, { exact: true });
      const loadFailed = page.getByText('Failed to fetch data', { exact: true });
      await expect(dashboardLoaded.or(loadFailed)).toBeVisible({ timeout: 10_000 });
      await page.waitForLoadState('networkidle');

      console.log(`[${party.role}] url=${new URL(page.url()).pathname}`);
      console.log(`[${party.role}] failed=${JSON.stringify(failedRequests)}`);
      if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${party.username}.png` });

      await expect(dashboardLoaded).toBeVisible();
      expect(failedRequests).toEqual([]);
    });
  }
});
