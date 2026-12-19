import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const providers = [
  { username: 'e2e-artist', role: 'ARTIST', path: '/dashboard/artist', identity: 'Your profile' },
  { username: 'e2e-service', role: 'SERVICE_PROVIDER', path: '/dashboard/service', identity: 'Your offering' },
  { username: 'e2e-venue', role: 'VENUE_MANAGER', path: '/dashboard/venue', identity: 'Your venues' },
];

async function login(page: Page, provider: typeof providers[number]) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(provider.username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  const response = page.waitForResponse(res => res.url().endsWith('/api/accounts/login/'));
  await page.locator('button[type="submit"]').click();
  const result = await response;
  expect(result.status()).toBe(200);
  expect((await result.json()).user.roles).toContain(provider.role);
  await expect(page).not.toHaveURL(/\/login$/);
  await page.evaluate(path => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, provider.path);
  await expect(page).toHaveURL(/\/provider-dashboard$/);
}

for (const provider of providers) {
  test(`${provider.role} account summary and availability navigation`, async ({ page }) => {
    await login(page, provider);
    const summary = page.getByLabel('Account summary');
    await expect(summary.getByRole('heading', { name: provider.identity, exact: true })).toBeVisible();
    await expect(page.getByText('Pending requests', { exact: true })).toBeVisible();
    const availability = summary.getByRole('region', { name: 'Availability: next 4 weeks', exact: true });
    for (const label of ['Waiting on a reply', 'Confirmed']) {
      const row = availability.locator('dl > div').filter({ has: page.getByText(label, { exact: true }) });
      await expect(row.locator('dt')).toHaveText(label);
      await expect(row.locator('dd')).toHaveText(/^\d+$/);
    }
    await availability.getByRole('link', { name: 'Open availability' }).click();
    await expect(page).toHaveURL(/\/provider-availability$/);
  });

  test(`${provider.role} identity navigation`, async ({ page }) => {
    await login(page, provider);
    const identity = page.getByRole('region', { name: provider.identity, exact: true });
    if (provider.role === 'ARTIST') {
      await expect(identity.getByRole('link', { name: 'View profile', exact: true })).toHaveAttribute('href', '/profile');
      await identity.getByRole('link', { name: 'Edit profile' }).click();
      await expect(page).toHaveURL(/\/profile\/edit$/);
    } else if (provider.role === 'SERVICE_PROVIDER') {
      await expect(identity).toContainText('Visitors see your public page, not this dashboard.');
      await identity.getByRole('link', { name: 'View your public page' }).click();
      await expect(page).toHaveURL(/\/vendor\/e2e-service$/);
    } else {
      const venue = identity.locator('a[href^="/locations/"]').first();
      await expect(venue).toBeVisible();
      const href = await venue.getAttribute('href');
      expect(href).toMatch(/^\/locations\/\d+$/);
      await venue.click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
    }
  });
}

test('failed requests leave the Bookings tab available', async ({ page }) => {
  await page.route('**/api/scheduling/requests/**', route => route.abort());
  await login(page, providers[0]);
  await expect(page.getByText("We couldn't load your requests", { exact: true })).toBeVisible();
  await expect(page.getByText('Your confirmed bookings are still shown. Nothing was changed.', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: "We couldn't load your requests" }).getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.getByRole('tab', { name: /^Bookings \(\d+\)$/ }).click();
  await expect(page.getByRole('tab', { name: /^Bookings/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toBeVisible();
  await expect(page.getByText('Confirmed times are the only ones in your schedule. Waiting times are provisional.', { exact: true })).toBeVisible();
});
