import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const BACKEND = 'http://127.0.0.1:8000';

const PROVIDERS = [
  { username: 'e2e-artist', label: 'Artist Workspace' },
  { username: 'e2e-service', label: 'Service Provider Workspace' },
  { username: 'e2e-venue', label: 'Venue Manager Workspace' },
];

test.describe('the provider dashboard names the role the account holds', () => {
  for (const provider of PROVIDERS) {
    test(provider.username, async ({ page, request }) => {
      const login = await request.post(`${BACKEND}/api/accounts/login/`, {
        data: { username: provider.username, password: E2E_ORGANIZER.password },
      });
      expect(login.ok()).toBeTruthy();
      const tokens = await login.json();
      await page.addInitScript((stored) => {
        localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
      }, tokens);

      await page.goto('/provider-dashboard');

      await expect(page.getByText(provider.label, { exact: true })).toBeVisible();
    });
  }
});
