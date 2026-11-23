import { test, expect } from '@playwright/test';

const PASSWORD = 'NewOrganizerPass!23';
const SHOT_DIR = process.env.SIGNUP_SHOT_DIR;

test('a new organizer signs up, is onboarded and signs back in', async ({ page }) => {
  const username = `e2e-new-organizer-${Date.now()}`;
  const shot = async (name: string) => {
    if (!SHOT_DIR) return;
    await page.waitForTimeout(400); // lets the progress bar finish moving
    await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage: true });
  };

  await page.goto('/register');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(`${username}@attica.test`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: /Event Organizer/ }).click();
  await shot('1-sign-up');
  const signUp = page.waitForResponse((res) => res.url().endsWith('/api/accounts/register/'));
  await page.getByRole('button', { name: 'Create account' }).click();
  expect((await signUp).status()).toBe(201);

  await expect(page, 'sign-up should lead to onboarding').toHaveURL(/\/onboarding$/);

  await page.getByPlaceholder('Your first name').fill('Naledi');
  await page.getByPlaceholder('Your last name').fill('Mokoena');
  await shot('2-onboarding');
  const saved = page.waitForResponse(
    (res) => res.url().includes('/api/accounts/profile') && res.request().method() !== 'OPTIONS',
  );
  await page.getByRole('button', { name: /Next|Finish/ }).click();
  expect((await saved).status(), 'onboarding should save the name').toBe(200);

  const finish = page.getByRole('button', { name: 'Finish' });
  if (await finish.isVisible()) await finish.click();
  await expect(page.getByText("You're all set!")).toBeVisible();
  await expect(page.getByRole('link', { name: 'Create your first event' })).toBeVisible();
  await shot('3-onboarding-done');

  await page.goto('/logout');
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(PASSWORD);
  await shot('4-sign-in');
  const signIn = page.waitForResponse((res) => res.url().endsWith('/api/accounts/login/'));
  await page.getByRole('button', { name: 'Log in' }).click();
  const login = await signIn;
  expect(login.status()).toBe(200);
  const body = await login.json();
  expect(body.user.roles).toContain('EVENT_ORGANIZER');
  expect(body.user.first_name).toBe('Naledi');
  expect(body.user.last_name).toBe('Mokoena');
  await expect(page).not.toHaveURL(/\/login$/);
});

test('sign-up says what to fix, and a corrected form goes through', async ({ page }) => {
  const username = `e2e-fix-organizer-${Date.now()}`;
  const requests: string[] = [];
  page.on('request', (req) => {
    if (req.url().endsWith('/api/accounts/register/')) requests.push(req.method());
  });
  const submit = page.getByRole('button', { name: 'Create account' });

  await page.goto('/register');
  await page.getByLabel('Username').fill('e2e-organizer');
  await page.getByLabel('Email').fill(`${username}@attica.test`);
  await page.getByLabel('Password').fill(PASSWORD);
  await submit.click();
  await expect(page.getByRole('alert').filter({ hasText: 'Choose at least one way to use Attica.' })).toBeVisible();
  expect(requests, 'a form with no role should not be sent').toEqual([]);

  await page.getByRole('button', { name: /Event Organizer/ }).click();
  await expect(page.getByText('Choose at least one way to use Attica.')).toHaveCount(0);
  await submit.click();
  await expect(page.getByRole('alert').filter({ hasText: 'A user with that username already exists.' })).toBeVisible();
  await expect(page.getByLabel('Username')).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/register$/);

  await page.getByLabel('Username').fill(username);
  await expect(page.getByText('A user with that username already exists.')).toHaveCount(0);
  await page.getByLabel('Email').fill('someone@nowhere');
  await submit.click();
  await expect(page.getByRole('alert').filter({ hasText: 'Enter a valid email address.' })).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);

  await page.getByLabel('Email').fill(`${username}@attica.test`);
  await submit.click();
  await expect(page).toHaveURL(/\/onboarding$/);
});

test('a sign-up asking for the role ADMIN is refused and creates no account', async ({ request }) => {
  const username = `e2e-self-admin-${Date.now()}`;

  const signUp = await request.post('/api/accounts/register/', {
    data: { username, email: `${username}@attica.test`, password: PASSWORD, roles: ['ADMIN'] },
  });
  expect(signUp.status()).toBe(400);
  expect(await signUp.json()).toHaveProperty('roles');

  const login = await request.post('/api/accounts/login/', { data: { username, password: PASSWORD } });
  expect(login.status(), 'the refused sign-up should leave no account to log in to').toBe(401);
});
