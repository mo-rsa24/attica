import { test, expect, type APIRequestContext } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const BACKEND = 'http://127.0.0.1:8000';
const password = E2E_ORGANIZER.password;
async function login(request: APIRequestContext, username: string) {
  const response = await request.post(`${BACKEND}/api/accounts/login/`, { data: { username, password } });
  expect(response.ok()).toBeTruthy();
  return response.json();
}

test('a new provider creates a weekly window and a distinct organizer can find it', async ({ page, request }) => {
  const stamp = Date.now();
  const username = `e2e-available-${stamp}`;
  const city = `FixtureCity${stamp}`;
  const displayName = `Fixture Artist ${stamp}`;
  const signUp = await request.post(`${BACKEND}/api/accounts/register/`, {
    data: { username, password, email: `${username}@attica.test`, roles: ['ARTIST'] },
  });
  expect(signUp.ok(), await signUp.text()).toBeTruthy();
  const provider = await login(request, username);
  const organizer = await login(request, E2E_ORGANIZER.username);
  const day = new Date(Date.now() + 14 * 86400_000);
  day.setUTCDate(day.getUTCDate() + ((5 - day.getUTCDay() + 7) % 7));
  day.setUTCHours(17, 0, 0, 0); // 19:00 Johannesburg, during the window.
  const end = new Date(day.getTime() + 3600_000);
  const find = async () => {
    const result = await request.get(`${BACKEND}/api/scheduling/availability/search/`, {
      headers: { Authorization: `Bearer ${organizer.access}` },
      params: { resource_type: 'artist', city, start_at: day.toISOString(), end_at: end.toISOString() },
    });
    expect(result.ok(), await result.text()).toBeTruthy();
    return (await result.json()).results;
  };
  await page.addInitScript(tokens => {
    localStorage.setItem('tokens', JSON.stringify(tokens));
    localStorage.setItem('currentRole', 'ARTIST');
  }, { access: provider.access, refresh: provider.refresh });
  await page.goto('/provider-availability');
  await expect(page.locator('[data-readiness]')).toHaveText('Not bookable yet');
  const profileButton = page.getByRole('button', { name: /Your profile/ });
  if (await profileButton.getAttribute('aria-expanded') === 'false') await profileButton.click();
  await page.getByLabel('Display name').fill(displayName);
  await page.getByLabel('City').fill(city);
  await page.getByLabel('Timezone', { exact: true }).selectOption('Africa/Johannesburg');
  await page.getByRole('button', { name: 'Create profile' }).click();
  const profile = page.getByRole('region', { name: 'Your profile' });
  await expect(profile.getByRole('button', { name: /Done: Your profile/ })).toContainText(displayName);
  await page.reload();
  await expect(profile.getByRole('button', { name: /Done: Your profile/ })).toContainText(displayName);
  expect(await find()).toEqual([]);

  const weeklyButton = page.getByRole('button', { name: /Weekly availability/ });
  if (await weeklyButton.getAttribute('aria-expanded') === 'false') await weeklyButton.click();
  const week = page.getByRole('region', { name: 'Weekly availability' });
  await week.getByLabel('Day').selectOption({ label: 'Friday' });
  await week.getByLabel('From', { exact: true }).fill('18:00');
  await week.getByLabel('To', { exact: true }).fill('21:00');
  await week.getByRole('button', { name: 'Add window' }).click();
  await expect(page.locator('[data-readiness]')).toHaveText('Organizers can find you');
  const results = await find();
  expect(results).toEqual([expect.objectContaining({
    display_name: displayName,
    windows: expect.arrayContaining([expect.objectContaining({ source: 'rule' })]),
  })]);
});
