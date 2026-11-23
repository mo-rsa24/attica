import { test, expect, Page, APIRequestContext, BrowserContext } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const BACKEND = 'http://localhost:8000';
const SHOT_DIR = process.env.WIZARD_SHOT_DIR;

async function authHeaders(request: APIRequestContext) {
  const res = await request.post(`${BACKEND}/api/accounts/login/`, {
    data: { username: E2E_ORGANIZER.username, password: E2E_ORGANIZER.password },
  });
  expect(res.ok()).toBeTruthy();
  const tokens = await res.json();
  return { tokens, headers: { Authorization: `Bearer ${tokens.access}` } };
}

async function openDraft(page: Page, request: APIRequestContext, steps: Record<string, unknown>) {
  const { tokens, headers } = await authHeaders(request);
  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, tokens);
  const created = await request.post(`${BACKEND}/api/events/event-drafts/`, { headers });
  const { id } = await created.json();
  const patched = await request.patch(`${BACKEND}/api/events/event-drafts/${id}/`, {
    headers,
    data: { current_step: 'step4', data: { steps } },
  });
  expect(patched.ok()).toBeTruthy();
  return { id, headers };
}

async function stubMapServices(page: Page, context: BrowserContext, reverseGate?: Promise<void>) {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -26.719, longitude: 27.836 });
  await page.route(/tile\.openstreetmap\.org|basemaps\.cartocdn\.com/, (route) => route.abort());
  await page.route('**/nominatim.openstreetmap.org/reverse**', async (route) => {
    if (reverseGate) await reverseGate;
    await route.fulfill({ json: { display_name: 'Detected Emfuleni' } });
  });
  await page.route('**/nominatim.openstreetmap.org/search**', (route) =>
    route.fulfill({
      json: [{ place_id: 1, lat: '-26.1076', lon: '28.0567', display_name: 'Picked Sandton' }],
    }),
  );
}

async function savedStep4(request: APIRequestContext, id: number, headers: Record<string, string>) {
  const res = await request.get(`${BACKEND}/api/events/event-drafts/${id}/`, { headers });
  return (await res.json()).data.steps.step4.location;
}

async function clickNextAndWaitForSave(page: Page, id: number) {
  const saved = page.waitForResponse(
    (res) => res.url().endsWith(`/api/events/event-drafts/${id}/`) && res.request().method() === 'PATCH',
  );
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  expect((await saved).ok()).toBeTruthy();
}

test.describe('wizard screens show and keep the real values', () => {
  test('an address picked before the location lookup returns is the one saved', async ({ page, context, request }) => {
    let releaseReverse: () => void = () => undefined;
    const reverseGate = new Promise<void>((resolve) => { releaseReverse = resolve; });
    await stubMapServices(page, context, reverseGate);
    const { id, headers } = await openDraft(page, request, { step1: { name: 'Step 4 race' } });

    const lookupStarted = page.waitForRequest('**/nominatim.openstreetmap.org/reverse**');
    await page.goto(`/listing/${id}/step4`);
    await lookupStarted;
    const addressBox = page.getByPlaceholder('Start typing an address...');
    await addressBox.fill('Sandton');
    await page.getByText('Picked Sandton', { exact: true }).click();

    const lookupFinished = page.waitForResponse('**/nominatim.openstreetmap.org/reverse**');
    releaseReverse();
    await lookupFinished;
    await page.waitForTimeout(300);

    await expect(addressBox).toHaveValue('Picked Sandton');
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/step4-picked-address-kept.png` });
    await clickNextAndWaitForSave(page, id);
    const location = await savedStep4(request, id, headers);
    expect(location.address).toBe('Picked Sandton');
    expect(location.lat).toBeCloseTo(-26.1076, 3);
  });

  test('returning to step 4 keeps the address already saved', async ({ page, context, request }) => {
    await stubMapServices(page, context);
    const saved = { lat: -26.1467, lon: 28.0436, address: 'Saved Rosebank' };
    const { id, headers } = await openDraft(page, request, {
      step1: { name: 'Step 4 return' },
      step4: { location: saved },
    });

    await page.goto(`/listing/${id}/step4`);
    const addressBox = page.getByPlaceholder('Start typing an address...');
    await expect(addressBox).toHaveValue('Saved Rosebank');
    await page.waitForTimeout(800);

    await expect(addressBox).toHaveValue('Saved Rosebank');
    await expect(page.getByText('Picked Sandton', { exact: true })).toHaveCount(0);
    await clickNextAndWaitForSave(page, id);
    expect((await savedStep4(request, id, headers)).address).toBe('Saved Rosebank');
  });

  test('the review screen shows the basics saved on step 1', async ({ page, request }) => {
    const { id } = await openDraft(page, request, {
      step1: {
        name: 'Review Title',
        date: '2030-12-31',
        selectedEventType: 'Concert',
        capacity: 250,
        eventDetails: {},
      },
    });

    await page.goto(`/listing/${id}/review`);

    await expect(page.getByText('Review Title', { exact: true })).toBeVisible();
    await expect(page.getByText('Concert', { exact: true })).toBeVisible();
    await expect(page.getByText('250', { exact: true })).toBeVisible();
    await expect(page.getByText('Pending details from Step 1')).toHaveCount(0);
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/review-shows-step1-basics.png`, fullPage: true });
  });
});
