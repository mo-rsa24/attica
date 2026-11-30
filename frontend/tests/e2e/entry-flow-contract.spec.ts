import { test, expect, type Page } from '@playwright/test';
import { safeReturnPath } from '../../src/utils/safeReturnPath.js';

// Synthetic API responses only. Run against an isolated frontend with globalSetup
// disabled: the repository's default setup uses a real backend and seeded users.
const access = `e30.${Buffer.from(JSON.stringify({ exp: 4102444800, user_id: 999 })).toString('base64url')}.synthetic`;
const tokens = { access, refresh: 'synthetic-refresh' };

async function mockApi(page: Page, role = 'EVENT_ORGANIZER') {
  const user = { id: 999, username: 'synthetic-entry', roles: [role], first_name: '', last_name: '' };
  const writes: { path: string; method: string; body: string }[] = [];
  let failBio = false;
  let failLogin = false;
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    // Do not intercept source modules as API responses.
    if (url.pathname.startsWith('/api/')) {
      const method = request.method();
      const path = url.pathname;
      if (['POST', 'PUT', 'PATCH'].includes(method)) {
        writes.push({ path, method, body: request.postData() || '' });
      }
      if (path === '/api/accounts/login/' || path === '/api/accounts/register/') {
        return route.fulfill({ status: failLogin ? 401 : 200, json: { ...tokens, user } });
      }
      if (path === '/api/accounts/me/') return route.fulfill({ json: user });
      if (path === '/api/accounts/profile/update/' && method === 'PATCH') return route.fulfill({ json: user });
      if (path === '/api/accounts/profile/' && method === 'PUT') {
        return route.fulfill({ status: failBio ? 500 : 200, json: { user, bio: 'Synthetic bio' } });
      }
      return route.fulfill({ json: [] });
    }
    const baseURL = test.info().project.use.baseURL;
    if (baseURL && url.origin === new URL(baseURL).origin) return route.continue();
    return route.abort();
  });
  return { writes, failBio: (value: boolean) => { failBio = value; }, failLogin: (value: boolean) => { failLogin = value; } };
}

async function submitLogin(page: Page) {
  await page.getByLabel('Username', { exact: true }).fill('synthetic-entry');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-test-only');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

test('return path accepts internal destinations and rejects invalid state', () => {
  for (const path of ['/events/999', '/artists?genre=jazz#results', '/']) expect(safeReturnPath(path)).toBe(path);
  for (const value of [undefined, null, {}, 42, '', 'https://example.invalid', '//example.invalid', '/\\example.invalid', '/login', '/register?next=1', '/logout', '/a/../login', '/bad\npath']) {
    expect(safeReturnPath(value)).toBe('/');
  }
});

for (const width of [1280, 390]) {
  test.describe(`entry contracts at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, serviceWorkers: 'block' });

    test('protected route survives failed login and successful retry', async ({ page }) => {
      const api = await mockApi(page);
      api.failLogin(true);
      await page.goto('/artists');
      await expect(page).toHaveURL('/login');
      await submitLogin(page);
      await expect(page.getByText('Invalid credentials', { exact: true })).toBeVisible();
      api.failLogin(false);
      await submitLogin(page);
      await expect(page).toHaveURL('/artists');
      expect(api.writes.filter(write => write.path === '/api/accounts/login/')).toHaveLength(2);
    });

    test('login preserves supplied search and hash; direct login falls back home', async ({ page }) => {
      await mockApi(page);
      await page.goto('/login');
      await page.evaluate(() => history.replaceState({ ...history.state, usr: { from: '/artists?genre=jazz#results' } }, '', '/login'));
      await page.reload();
      await submitLogin(page);
      await expect(page).toHaveURL('/artists?genre=jazz#results');
      await page.evaluate(() => localStorage.clear());
      await page.goto('/login');
      await submitLogin(page);
      await expect(page).toHaveURL('/');
    });

    for (const [role, label] of [['ARTIST', 'Bio'], ['SERVICE_PROVIDER', 'Service description'], ['VENUE_MANAGER', 'Venue description']]) {
      test(`${role} retains bio on failure and saves on retry`, async ({ page }) => {
        const api = await mockApi(page, role);
        await page.addInitScript(value => localStorage.setItem('tokens', JSON.stringify(value)), tokens);
        await page.goto('/onboarding');
        // Wait for the account fetch to select the provider's steps.
        await expect(page.getByText('Step 1 of 4', { exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await page.getByLabel(label, { exact: true }).fill('Synthetic bio');
        api.failBio(true);
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(page.getByText('Failed to save. Please try again.', { exact: true })).toBeVisible();
        await expect(page.getByLabel(label, { exact: true })).toHaveValue('Synthetic bio');
        api.failBio(false);
        await page.getByRole('button', { name: 'Next', exact: true }).click();
        await expect(page.getByText('Step 3 of 4', { exact: true })).toBeVisible();
        const saves = api.writes.filter(write => write.path === '/api/accounts/profile/');
        expect(saves).toHaveLength(2);
        for (const save of saves) {
          expect(save.method).toBe('PUT');
          expect(save.body).toContain('name="bio"');
          expect(save.body).toContain('Synthetic bio');
        }
        await page.getByRole('button', { name: 'Finish', exact: true }).click();
        await expect(page.getByRole('heading', { name: "You're all set!" })).toBeVisible();
      });
    }

    test('organizer sign-up still enters and completes basics', async ({ page }) => {
      const api = await mockApi(page);
      await page.goto('/register');
      await page.getByLabel('Username', { exact: true }).fill('synthetic-entry');
      await page.getByLabel('Email', { exact: true }).fill('entry@example.invalid');
      await page.getByLabel('Password', { exact: true }).fill('synthetic-test-only');
      await page.getByRole('button', { name: /Event Organizer/ }).click();
      await page.getByRole('button', { name: 'Create account', exact: true }).click();
      await expect(page).toHaveURL('/onboarding');
      await page.getByRole('button', { name: 'Finish', exact: true }).click();
      await expect(page.getByRole('heading', { name: "You're all set!" })).toBeVisible();
      expect(api.writes.some(write => write.path === '/api/accounts/register/')).toBe(true);
      expect(api.writes.some(write => write.path === '/api/accounts/profile/update/' && write.method === 'PATCH')).toBe(true);
      expect(api.writes.some(write => write.path === '/api/accounts/profile/')).toBe(false);
    });
  });
}
