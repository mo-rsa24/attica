import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const SHOT_DIR = process.env.WORKSPACE_SHOT_DIR;
const WIDTHS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 844 },
];

async function openWorkspace(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(E2E_ORGANIZER.username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/events/new');
  await expect(page.getByRole('main', { name: 'Week calendar' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Next week' }).click();
}

/** Earlier runs leave drafts behind, so walk forward to a week where this slot is uncovered. */
async function goToFreeWeek(page: Page, day: number, hour: number) {
  let weeksAhead = 1;
  for (; weeksAhead < 80; weeksAhead += 1) {
    await page.locator(`[data-day="${day}"]`).click();
    const covered = await page.locator(`[data-slot="${day}-${hour}"]`).evaluate((slot) => {
      const box = slot.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) !== slot;
    });
    if (!covered) return weeksAhead;
    await page.getByRole('button', { name: 'Next week' }).click();
  }
  throw new Error('no free week found');
}

/** With the panel open the columns are narrowest, which is where a name can collapse. */
async function panelReopensBeside(page: Page, block: ReturnType<Page['getByRole']>) {
  await block.click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await expect(panel).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) > 860) {
    await expect(block.locator('span').first(), 'the name must survive a narrow column').toBeVisible();
  }
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
}

for (const screen of WIDTHS) {
  test(`a clicked slot and the popover save a draft on ${screen.name}`, async ({ page }) => {
    await openWorkspace(page, screen.width, screen.height);
    const weeksAhead = await goToFreeWeek(page, 2, 18);
    await page.getByRole('button', { name: 'Add an event on Wednesday at 18:00' }).click();

    const popover = page.getByRole('dialog', { name: /New event, Wed/ });
    await expect(popover).toBeVisible();
    await expect(popover.getByLabel('Starts')).toHaveValue('18:00');
    await expect(popover.getByLabel('Ends')).toHaveValue('19:00');
    const name = `Workspace ${screen.name} ${Date.now()}`;
    await popover.getByLabel('Event name').fill(name);
    await popover.getByLabel('Expected guests').fill('120');
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-popover.png` });

    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/api/events/event-drafts/') && r.request().method() === 'POST',
    );
    await popover.getByRole('button', { name: 'Continue' }).click();
    const response = await saved;
    expect(response.status()).toBe(201);
    const step1 = (await response.json()).data.steps.step1;
    expect(step1.name).toBe(name);
    expect(step1.guest_count).toBe(120);
    expect(step1.end_time).toBe('19:00');
    expect(new Date(step1.end_date).getTime() - new Date(step1.start_date).getTime()).toBe(60 * 60 * 1000);

    await expect(popover).toHaveCount(0);
    const panel = page.getByRole('complementary', { name: 'Event details' });
    await expect(panel.getByLabel('Description')).toBeFocused();
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-panel.png` });
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    const block = page.getByRole('button', { name: new RegExp(`${name}, draft, 18:00 to 19:00`) });
    await expect(block).toBeVisible();
    await expect(block).toBeFocused();
    await expect(block.locator('span').first(), 'the event name must stay readable').toBeVisible();
    await panelReopensBeside(page, block);
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-saved.png` });

    await page.reload();
    await page.waitForLoadState('networkidle');
    for (let week = 0; week < weeksAhead; week += 1) {
      await page.getByRole('button', { name: 'Next week' }).click();
    }
    await page.locator('[data-day="2"]').click();
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible();
  });
}

test('the popover refuses an end before the start and saves nothing', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  let posted = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/api/events/event-drafts/') && r.method() === 'POST') posted += 1;
  });
  await goToFreeWeek(page, 1, 12);
  await page.getByRole('button', { name: 'Add an event on Tuesday at 12:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event, Tue/ });
  await popover.getByLabel('Event name').fill('Backwards event');
  await popover.getByLabel('Ends').fill('11:00');
  await popover.getByRole('button', { name: 'Continue' }).click();
  await expect(popover.getByRole('alert')).toHaveText('The event must end after it starts.');
  expect(posted).toBe(0);
});

test('the week works by keyboard alone', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const start = page.locator('[data-slot][tabindex="0"]');
  await expect(start).toHaveCount(1);
  await start.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-slot="1-11"]')).toBeFocused();
  await expect(page.locator('[data-slot][tabindex="0"]')).toHaveCount(1);

  await page.keyboard.press('Enter');
  const popover = page.getByRole('dialog', { name: /New event, Tue/ });
  await expect(popover.getByLabel('Event name')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(popover).toHaveCount(0);
  await expect(page.locator('[data-slot="1-11"]')).toBeFocused();

  await page.keyboard.press('Enter');
  const name = `Keyboard ${Date.now()}`;
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await expect(panel.getByLabel('Expected guests')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  const block = page.getByRole('button', { name: new RegExp(`${name}, draft`) });
  await expect(block).toBeFocused();
});

test('two events at the same time both stay reachable', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await goToFreeWeek(page, 3, 15);
  const names = [`Overlap one ${Date.now()}`, `Overlap two ${Date.now()}`];
  for (const name of names) {
    await page.locator('[data-slot="3-15"]').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
    const panel = page.getByRole('complementary', { name: 'Event details' });
    await expect(panel.getByLabel('Expected guests')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeFocused();
  }
  for (const name of names) {
    await page.getByRole('button', { name: new RegExp(name) }).click({ trial: true });
  }
});

test('the panel saves its fields, keeps other sections and survives a reload', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const weeksAhead = await goToFreeWeek(page, 4, 14);
  await page.getByRole('button', { name: 'Add an event on Friday at 14:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event, Fri/ });
  const name = `Panel ${Date.now()}`;
  await popover.getByLabel('Event name').fill(name);
  await popover.getByLabel('Expected guests').fill('80');
  const created = page.waitForResponse(
    (r) => r.url().endsWith('/api/events/event-drafts/') && r.request().method() === 'POST',
  );
  await popover.getByRole('button', { name: 'Continue' }).click();
  const draft = await (await created).json();

  const headers = {
    Authorization: `Bearer ${await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access)}`,
  };
  const url = `http://127.0.0.1:8000/api/events/event-drafts/${draft.id}/`;
  const seeded = { ...draft.data.steps, step5: { base_price: '275.00' } };
  expect((await page.request.patch(url, { headers, data: { data: { steps: seeded } } })).ok()).toBeTruthy();
  await page.reload();
  await page.waitForLoadState('networkidle');
  for (let week = 0; week < weeksAhead; week += 1) {
    await page.getByRole('button', { name: 'Next week' }).click();
  }
  await page.getByRole('button', { name: new RegExp(name) }).click();

  const panel = page.getByRole('complementary', { name: 'Event details' });
  await panel.getByLabel('Description').fill('Live music on the roof.');
  await panel.getByRole('button', { name: 'Concert' }).click();
  await panel.getByRole('button', { name: '+ Photos, genres and extras' }).click();
  await panel.getByLabel('Additional notes').fill('Parking at the back.');
  await panel.getByLabel('Bar Available').check();
  await panel.getByRole('button', { name: 'When and guests' }).click();
  await panel.getByLabel('End date').fill(await panel.getByLabel('Start date').inputValue().then((day) => {
    const next = new Date(`${day}T12:00:00`);
    next.setDate(next.getDate() + 1);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  }));
  await panel.getByLabel('End time').fill('01:00');
  await expect(panel.getByRole('status')).toHaveText('Draft saved', { timeout: 5_000 });
  await expect.poll(async () => {
    const body = await (await page.request.get(url, { headers })).json();
    return body.data.steps.step1.end_time;
  }).toBe('01:00');

  const body = await (await page.request.get(url, { headers })).json();
  const { step1, step5, step7 } = body.data.steps;
  expect(step1.description).toBe('Live music on the roof.');
  expect(step1.notes).toBe('Live music on the roof.\n\nParking at the back.');
  expect(step1.selectedEventType).toBe('Concert');
  expect(step5.base_price).toBe('275.00');
  expect(step7.features).toEqual(['Bar Available']);
  expect(new Date(step1.end_date).getTime()).toBeGreaterThan(new Date(step1.start_date).getTime());

  await page.reload();
  await page.waitForLoadState('networkidle');
  for (let week = 0; week < weeksAhead; week += 1) {
    await page.getByRole('button', { name: 'Next week' }).click();
  }
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await panel.getByRole('button', { name: 'About the event' }).click();
  await expect(panel.getByLabel('Description')).toHaveValue('Live music on the roof.');
});

test('the panel shows when the end is before the start', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await goToFreeWeek(page, 5, 13);
  await page.getByRole('button', { name: 'Add an event on Saturday at 13:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event, Sat/ });
  await popover.getByLabel('Event name').fill(`Schedule ${Date.now()}`);
  await popover.getByRole('button', { name: 'Continue' }).click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await panel.getByLabel('End time').fill('12:00');
  await expect(panel.getByRole('alert')).toHaveText('The event must end after it starts.');
  await expect(panel.getByRole('button', { name: /details left/ })).toContainText('5 details left');
});

test('Escape during a save does not abandon the popover', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await goToFreeWeek(page, 6, 16);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/events/event-drafts/', async (route) => {
    if (route.request().method() === 'POST') await held;
    await route.continue();
  });
  await page.getByRole('button', { name: 'Add an event on Sunday at 16:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event, Sun/ });
  await popover.getByLabel('Event name').fill(`Slow save ${Date.now()}`);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(popover).toBeVisible();
  release();
  await expect(popover).toHaveCount(0);
  await expect(page.getByRole('complementary', { name: 'Event details' })).toBeVisible();
});

async function newDraftInPanel(page: Page, day: number, dayName: string, hour: number, guests = '60') {
  await goToFreeWeek(page, day, hour);
  await page.getByRole('button', { name: `Add an event on ${dayName} at ${hour}:00` }).click();
  const popover = page.getByRole('dialog', { name: /New event/ });
  await popover.getByLabel('Event name').fill(`${dayName} ${Date.now()}`);
  await popover.getByLabel('Expected guests').fill(guests);
  const created = page.waitForResponse(
    (r) => r.url().endsWith('/api/events/event-drafts/') && r.request().method() === 'POST',
  );
  await popover.getByRole('button', { name: 'Continue' }).click();
  const draft = await (await created).json();
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access);
  const headers = { Authorization: `Bearer ${token}` };
  const url = `http://127.0.0.1:8000/api/events/event-drafts/${draft.id}/`;
  const readSteps = async () => (await (await page.request.get(url, { headers })).json()).data.steps;
  return { draft, readSteps, panel: page.getByRole('complementary', { name: 'Event details' }) };
}

test('a typed address keeps its province in the published text', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel, readSteps } = await newDraftInPanel(page, 0, 'Monday', 12);
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('12 Long Street, Observatory');
  await panel.getByLabel('Province').selectOption('Western Cape');
  await expect.poll(async () => (await readSteps()).step1.region).toBe('Western Cape');
  const { step4 } = await readSteps();
  expect(step4.location.entered).toBe('12 Long Street, Observatory');
  expect(step4.location.address).toBe('12 Long Street, Observatory, Western Cape');

  await panel.getByLabel('Province').selectOption('Gauteng');
  await expect.poll(async () => (await readSteps()).step4.location.address)
    .toBe('12 Long Street, Observatory, Gauteng');
});

test('a listed venue fills the address and its real province', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel, readSteps } = await newDraftInPanel(page, 1, 'Tuesday', 13);
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('Somtseu');
  await panel.getByRole('group', { name: 'Listed venues' }).getByRole('button', { name: /Durban July/ }).click();
  await expect(panel.getByLabel('Province')).toHaveValue('KwaZulu-Natal');
  await expect(panel.getByText('Filled in from the venue.')).toBeVisible();
  await expect.poll(async () => (await readSteps()).step1.region).toBe('KwaZulu-Natal');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/desktop-where.png` });
  expect((await readSteps()).step4.location.address).toContain('Durban July');
});

test('a typed address fills its province when the venues agree on the place', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel, readSteps } = await newDraftInPanel(page, 0, 'Monday', 19);
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('12 Main Road, Sandton');
  await expect(panel.getByLabel('Province')).toHaveValue('Gauteng');
  await expect(panel.getByText('Filled in from the address.')).toBeVisible();
  await expect(panel.getByText('so pick its province')).toHaveCount(0);
  await expect.poll(async () => (await readSteps()).step1.region).toBe('Gauteng');

  await panel.getByLabel('Address', { exact: true }).fill('7 Hill Road, Sample Town');
  await expect(panel.getByLabel('Province')).toHaveValue('');
  await expect(panel.getByText('Filled in from the address.')).toHaveCount(0);
  await expect(panel.getByText('so pick its province')).toBeVisible();
});

test('a named city fills the province, and a street named after a city does not', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 3, 'Thursday', 15);
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('8 Bree Street, Cape Town');
  await expect(panel.getByLabel('Province')).toHaveValue('Western Cape');

  const lookedUp = page.waitForResponse((r) => r.url().includes('/api/locations/search/') && r.url().includes('Sample'));
  await panel.getByLabel('Address', { exact: true }).fill('12 Durban Road, Sample Town');
  await lookedUp;
  await expect(panel.getByLabel('Province')).toHaveValue('');
});

test('a province the organizer chose is never replaced by a later address', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 5, 'Saturday', 19);
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('7 Hill Road, Sample Town');
  await panel.getByLabel('Province').selectOption('Limpopo');

  const lookedUp = page.waitForResponse((r) => r.url().includes('/api/locations/search/?q=Sandton'));
  await panel.getByLabel('Address', { exact: true }).fill('12 Main Road, Sandton');
  await lookedUp;
  await page.waitForTimeout(200);
  await expect(panel.getByLabel('Province')).toHaveValue('Limpopo');
  await expect(panel.getByText('Filled in from the address.')).toHaveCount(0);
});

test('tickets start at R 150 and save their changes', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { draft, panel, readSteps } = await newDraftInPanel(page, 2, 'Wednesday', 11, '200');
  expect(draft.data.steps.step5.base_price).toBe(150);
  await panel.getByRole('button', { name: /^Tickets/ }).click();
  await expect(panel.getByText('R 30', { exact: false })).toBeVisible();
  await panel.getByLabel('Ticket price (ZAR)').fill('95');
  await panel.getByLabel('Refund policy').selectOption('custom');
  await panel.getByLabel('Your refund policy').fill('Refunds until Friday.');
  await panel.getByLabel('Age restricted (18+)').check();
  await panel.getByLabel('Invite-only access').check();
  await expect.poll(async () => (await readSteps()).step5.refund_policy).toBe('Refunds until Friday.');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/desktop-tickets.png` });
  const { step5 } = await readSteps();
  expect(step5).toMatchObject({
    base_price: '95', custom_policy: 'Refunds until Friday.', is_age_restricted: true, access_type: 'private',
  });
});

async function fillToPublishable(panel: ReturnType<Page['getByRole']>) {
  await panel.getByLabel('Description').fill('An evening of live music.');
  await panel.getByRole('button', { name: 'Next: Where' }).click();
  await panel.getByLabel('Address', { exact: true }).fill('12 Main Road, Sandton');
  await panel.getByLabel('Province').selectOption('Gauteng');
  await expect(panel.getByRole('button', { name: 'Ready to publish' })).toBeVisible();
}

for (const screen of WIDTHS) {
  test(`an organizer publishes from a calendar slot on ${screen.name}`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await page.goto('/login');
    await page.getByPlaceholder('Enter your username').fill(E2E_ORGANIZER.username);
    await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.locator('nav.navbar-atmosphere').getByRole('link', { name: 'Create event' }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/events\/new$/);
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Next week' }).click();
    const { panel } = await newDraftInPanel(page, 3, 'Thursday', 17, '150');
    await fillToPublishable(panel);
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-ready.png` });

    await panel.getByRole('button', { name: 'Review and publish' }).click();
    const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
    await expect(review.getByText('R 150, up to 10 each, full refund')).toBeVisible();
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-review.png` });

    // The server is held, so anything saying Published before it answers fails here.
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/publish/', async (route) => { await held; await route.continue(); });
    const answer = page.waitForResponse((r) => r.url().endsWith('/publish/'));
    await review.getByRole('button', { name: 'Publish now' }).click();
    await expect(review.getByRole('button', { name: 'Publishing' })).toBeVisible();
    await expect(panel.getByText('You are editing a live event')).toHaveCount(0);
    await expect(panel.getByRole('status').first()).not.toHaveText('Published');
    release();

    const published = await answer;
    expect(published.status()).toBe(200);
    const eventId = (await published.json()).published_event_id;
    await expect(panel.getByText('You are editing a live event')).toBeVisible();
    await expect(panel.getByRole('status').first()).toHaveText('Published');
    await expect(panel.getByLabel('Event name')).toBeDisabled();
    await expect(panel.getByRole('button', { name: /^Next:/ })).toHaveCount(0);
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-published.png` });

    const token = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access);
    const event = await (await page.request.get(`http://127.0.0.1:8000/api/events/events/${eventId}/`, {
      headers: { Authorization: `Bearer ${token}` },
    })).json();
    expect(event.status).toBe('published');
    expect(event.guest_count).toBe(150);
    expect(event.venue).toBe('12 Main Road, Sandton, Gauteng');
    expect(Number(event.base_price)).toBe(150);

    await panel.getByRole('link', { name: 'Open guest page' }).click();
    await expect(page).toHaveURL(new RegExp(`/events/${eventId}$`));
  });
}

test('the review names what is missing and opens its section', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 4, 'Friday', 12);
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  await expect(review.getByRole('alert')).toContainText('Add a description, a province and an address before publishing.');
  await expect(review.getByRole('button', { name: 'Publish now' })).toBeDisabled();
  await review.getByRole('button', { name: 'Add a province and an address in Where' }).click();
  await expect(review).toHaveCount(0);
  await expect(panel.getByLabel('Address', { exact: true })).toBeFocused();
});

test('a server refusal stays on the review and publishes nothing', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 5, 'Saturday', 12);
  await fillToPublishable(panel);
  await page.route('**/publish/', (route) => route.fulfill({
    status: 400, contentType: 'application/json', body: JSON.stringify({ start_date: ['This event has already started.'] }),
  }));
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  await review.getByRole('button', { name: 'Publish now' }).click();
  await expect(review.getByRole('alert')).toHaveText('This event has already started.');
  await expect(panel.getByRole('status').first()).not.toHaveText('Published');
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Review and publish' })).toBeFocused();
});

test('Create event pressed on the calendar opens a new event', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await page.locator('nav.navbar-atmosphere').getByRole('link', { name: 'Create event' }).filter({ visible: true }).click();
  await expect(page.getByRole('dialog', { name: /New event/ })).toBeVisible();
});

async function expectOnScreen(page: Page, target: ReturnType<Page['getByRole']>) {
  const box = await target.boundingBox();
  const view = page.viewportSize();
  expect(box, 'the element must be on the page').not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(view!.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(view!.height);
}

for (const width of [861, 1000, 1160]) {
  test(`the whole flow works at ${width} px wide`, async ({ page }) => {
    test.setTimeout(60_000);
    await openWorkspace(page, width, 800);
    for (const [day, dayName, hour] of [[0, 'Monday', 10], [3, 'Thursday', 22], [6, 'Sunday', 23]] as const) {
      await goToFreeWeek(page, day, hour);
      await page.getByRole('button', { name: `Add an event on ${dayName} at ${hour}:00` }).click();
      const popover = page.getByRole('dialog', { name: /New event/ });
      await expect(popover).toBeVisible();
      await expectOnScreen(page, popover);
      await page.keyboard.press('Escape');
      await expect(popover).toHaveCount(0);
    }

    const { panel } = await newDraftInPanel(page, 2, 'Wednesday', 14);
    await expectOnScreen(page, panel);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const name of [/^When and guests/, /^Where/, /^Tickets/, /^About the event/]) {
      await panel.getByRole('button', { name }).click();
      await expect(panel.getByRole('button', { name })).toHaveAttribute('aria-expanded', 'true');
    }
    await fillToPublishable(panel);
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/tablet-${width}.png` });
    await panel.getByRole('button', { name: 'Review and publish' }).click();
    const answer = page.waitForResponse((r) => r.url().endsWith('/publish/'));
    await panel.getByRole('dialog', { name: 'Ready to publish?' }).getByRole('button', { name: 'Publish now' }).click();
    expect((await answer).status()).toBe(200);
    await expect(panel.getByText('You are editing a live event')).toBeVisible();
  });
}

async function tabTo(page: Page, target: ReturnType<Page['locator']>, key = 'Tab', limit = 120) {
  for (let press = 0; press < limit; press += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  throw new Error(`keyboard never reached ${target}`);
}

test('the whole flow is completed by keyboard alone', async ({ page }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const weeksAhead = await goToFreeWeek(page, 4, 15);
  await page.reload();
  await page.waitForLoadState('networkidle');
  const nextWeek = page.getByRole('button', { name: 'Next week' });
  await tabTo(page, nextWeek);
  for (let week = 0; week < weeksAhead; week += 1) await page.keyboard.press('Enter');

  await tabTo(page, page.locator('[data-slot][tabindex="0"]'));
  const from = (await page.locator('[data-slot][tabindex="0"]').getAttribute('data-slot'))!.split('-').map(Number);
  for (let move = from[0]; move < 4; move += 1) await page.keyboard.press('ArrowRight');
  for (let move = from[1]; move < 15; move += 1) await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-slot="4-15"]')).toBeFocused();
  await page.keyboard.press('Enter');

  const popover = page.getByRole('dialog', { name: /New event, Fri/ });
  const name = `Keyboard only ${Date.now()}`;
  await page.keyboard.type(name);
  await tabTo(page, popover.getByLabel('Expected guests'));
  await page.keyboard.type('90');
  await page.keyboard.press('Enter');

  const panel = page.getByRole('complementary', { name: 'Event details' });
  await expect(panel.getByLabel('Description')).toBeFocused();
  await page.keyboard.type('Typed without a mouse.');
  await tabTo(page, panel.getByRole('button', { name: 'Next: Where' }));
  await page.keyboard.press('Enter');
  await expect(panel.getByLabel('Address', { exact: true })).toBeFocused();
  await page.keyboard.type('5 Keyboard Street, Rosebank');
  await tabTo(page, panel.getByLabel('Province'));
  await page.keyboard.type('Gauteng');
  await expect(panel.getByLabel('Province')).toHaveValue('Gauteng');
  await expect(panel.getByRole('button', { name: 'Ready to publish' })).toBeVisible();

  await tabTo(page, panel.locator('[data-review-button]').first(), 'Shift+Tab');
  await page.keyboard.press('Enter');
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  await expect(review.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  await expect(panel.locator('[data-review-button]').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await tabTo(page, review.getByRole('button', { name: 'Publish now' }));
  const answer = page.waitForResponse((r) => r.url().endsWith('/publish/'));
  await page.keyboard.press('Enter');
  expect((await answer).status()).toBe(200);

  const guestLink = panel.getByRole('link', { name: 'Open guest page' });
  await expect(guestLink).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await tabTo(page, panel.getByRole('button', { name: 'Close event details' }), 'Shift+Tab');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole('button', { name: new RegExp(`${name}, published`) })).toBeFocused();
});

for (const width of [1000, 1280]) {
  test(`clicks sent straight after an action reach their own button at ${width} px`, async ({ page }) => {
    await openWorkspace(page, width, 800);
    const { panel } = await newDraftInPanel(page, 1, 'Tuesday', 16);
    const clickNow = async (target: ReturnType<Page['getByRole']>) => {
      await target.scrollIntoViewIfNeeded();
      const box = (await target.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    for (const name of [/^Where/, /^Tickets/, /^When and guests/, /^About the event/, /^Where/]) {
      const head = panel.getByRole('button', { name });
      await clickNow(head);
      await expect(head).toHaveAttribute('aria-expanded', 'true');
    }
    await clickNow(panel.getByRole('button', { name: 'Review and publish' }));
    const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
    await clickNow(review.getByRole('button', { name: 'Keep editing' }));
    await expect(review).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: /New event/ }), 'no click may reach the calendar behind').toHaveCount(0);
    await expect(panel).toBeVisible();
  });
}

test('a draft list that answers after a save keeps the new event on screen', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/events/event-drafts/?mine=1', async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  await page.goto('/events/new');
  await expect(page.getByRole('main', { name: 'Week calendar' })).toBeVisible();
  await page.getByRole('button', { name: 'Next week' }).click();
  await page.getByRole('button', { name: 'Add an event on Monday at 20:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event/ });
  const name = `Late list ${Date.now()}`;
  await popover.getByLabel('Event name').fill(name);
  await popover.getByLabel('Expected guests').fill('40');
  await popover.getByRole('button', { name: 'Continue' }).click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await expect(panel.getByLabel('Description')).toBeVisible();

  const answered = page.waitForResponse((r) => r.url().includes('/event-drafts/?mine=1'));
  release();
  await answered;
  await page.waitForTimeout(200);
  await expect(panel.getByLabel('Description')).toBeVisible();
  await expect(page.locator(`[data-block][aria-label^="${name}, "]`)).toBeVisible();
});

test('a double click creates one draft and publishes once', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await goToFreeWeek(page, 0, 20);
  const calls = { drafts: 0, publishes: 0 };
  page.on('request', (r) => {
    if (r.method() !== 'POST') return;
    if (r.url().endsWith('/api/events/event-drafts/')) calls.drafts += 1;
    if (r.url().endsWith('/publish/')) calls.publishes += 1;
  });
  await page.getByRole('button', { name: 'Add an event on Monday at 20:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event/ });
  await popover.getByLabel('Event name').fill(`Double ${Date.now()}`);
  await popover.getByLabel('Expected guests').fill('40');
  await popover.getByRole('button', { name: 'Continue' }).dblclick();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await expect(panel).toBeVisible();
  await fillToPublishable(panel);
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  await panel.getByRole('dialog', { name: 'Ready to publish?' }).getByRole('button', { name: 'Publish now' }).dblclick();
  await expect(panel.getByText('You are editing a live event')).toBeVisible();
  await page.waitForTimeout(300);
  expect(calls).toEqual({ drafts: 1, publishes: 1 });
});

const VENUE = 'E2E Venue Hall';

test('a venue request sends the real guests and fills an empty address', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { draft, panel } = await newDraftInPanel(page, 0, 'Monday', 14, '200');
  await panel.getByRole('button', { name: /^Where/ }).click();
  const row = panel.locator(`[data-provider="${VENUE}"]`);
  await expect(row).toContainText('Not requested');
  await expect(row).toContainText('Gauteng, holds 500');

  const sent = page.waitForRequest((r) => r.url().endsWith('/api/scheduling/requests/create/'));
  await row.getByRole('button', { name: `Request, ${VENUE}` }).click();
  const body = (await sent).postDataJSON();
  expect(body.attendee_count).toBe(200);
  expect(body.event_draft_id).toBe(draft.id);
  expect(new Date(body.end_at).getTime() - new Date(body.start_at).getTime()).toBe(60 * 60 * 1000);

  await expect(row).toContainText('Waiting for reply');
  await expect(panel.getByLabel('Address', { exact: true })).toHaveValue(`${VENUE}, 5 Test Avenue, Sandton, Gauteng`);
  await expect(panel.getByLabel('Province')).toHaveValue('Gauteng');

  await row.getByRole('button', { name: `Withdraw, ${VENUE}` }).click();
  await expect(row).toContainText('Withdrawn');
  await expect(row.getByRole('button', { name: `Request again, ${VENUE}` })).toBeDisabled();
});

test('a typed address stays, and the row offers to use the venue address', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel, readSteps } = await newDraftInPanel(page, 1, 'Tuesday', 15);
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('Sandton');
  const row = panel.locator(`[data-provider="${VENUE}"]`);
  await row.getByRole('button', { name: `Request, ${VENUE}` }).click();
  await expect(row).toContainText('Waiting for reply');
  await expect(panel.getByLabel('Address', { exact: true })).toHaveValue('Sandton');
  await expect(panel.getByLabel('Province')).toHaveValue('Gauteng');
  await expect(panel.getByText('Filled in from the address.')).toBeVisible();

  await row.getByRole('button', { name: `Use this address, ${VENUE}` }).click();
  await expect(panel.getByLabel('Address', { exact: true })).toHaveValue(`${VENUE}, 5 Test Avenue, Sandton, Gauteng`);
  await expect(panel.getByLabel('Province')).toHaveValue('Gauteng');
  await expect(row.getByRole('button', { name: `Use this address, ${VENUE}` })).toHaveCount(0);
  await expect.poll(async () => (await readSteps()).step4.location.id).toBeGreaterThan(0);
});

test('a venue cannot be requested before the guests are known', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await goToFreeWeek(page, 2, 16);
  await page.getByRole('button', { name: 'Add an event on Wednesday at 16:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event/ });
  await popover.getByLabel('Event name').fill(`No guests ${Date.now()}`);
  await popover.getByRole('button', { name: 'Continue' }).click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await panel.getByRole('button', { name: /^Where/ }).click();
  let sent = 0;
  page.on('request', (r) => { if (r.url().endsWith('/api/scheduling/requests/create/')) sent += 1; });
  await panel.locator(`[data-provider="${VENUE}"]`).getByRole('button', { name: `Request, ${VENUE}` }).click();
  await expect(panel.getByRole('alert')).toHaveText('Add the expected guests in When and guests before sending a request.');
  expect(sent).toBe(0);
});

test('the row shows the manager accepting from their own login', async ({ page, request }) => {
  test.setTimeout(45_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 3, 'Thursday', 13);
  await panel.getByRole('button', { name: /^Where/ }).click();
  const row = panel.locator(`[data-provider="${VENUE}"]`);
  const created = page.waitForResponse((r) => r.url().endsWith('/api/scheduling/requests/create/'));
  await row.getByRole('button', { name: `Request, ${VENUE}` }).click();
  const requestId = (await (await created).json()).id;
  await expect(row).toContainText('Waiting for reply');

  const login = await request.post('http://127.0.0.1:8000/api/accounts/login/', {
    data: { username: 'e2e-venue', password: E2E_ORGANIZER.password },
  });
  const { access } = await login.json();
  const approved = await request.post(`http://127.0.0.1:8000/api/scheduling/requests/${requestId}/approve/`, {
    headers: { Authorization: `Bearer ${access}` }, data: {},
  });
  expect(approved.status()).toBe(200);
  await expect(row).toContainText('Accepted, hold needed', { timeout: 15_000 });
});

async function managerApi(request: APIRequestContext, username = 'e2e-venue') {
  const login = await request.post('http://127.0.0.1:8000/api/accounts/login/', {
    data: { username, password: E2E_ORGANIZER.password },
  });
  const { access } = await login.json();
  const headers = { Authorization: `Bearer ${access}` };
  return (path: string, data: Record<string, unknown> = {}) => request.post(
    `http://127.0.0.1:8000/api/scheduling/requests/${path}`, { headers, data },
  );
}

async function requestVenue(page: Page, panel: ReturnType<Page['getByRole']>, name: string) {
  await panel.getByLabel('Search by name, @handle or city').fill(name);
  const row = panel.locator(`[data-provider="${name}"]`);
  const created = page.waitForResponse((r) => r.url().endsWith('/api/scheduling/requests/create/'));
  await row.getByRole('button', { name: `Request, ${name}` }).click();
  const answer = await created;
  expect(answer.status()).toBe(201);
  await expect(row).toContainText('Waiting for reply');
  return { row, id: (await answer.json()).id as number };
}

const wake = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));

test('a new time is shown first, then accepted, held, let go and held again', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 4, 'Friday', 15, '200');
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, VENUE);
  const manager = await managerApi(request);
  const asked = await (await page.request.get(`http://127.0.0.1:8000/api/scheduling/requests/${id}/`, {
    headers: { Authorization: `Bearer ${await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access)}` },
  })).json();
  const newStart = new Date(new Date(asked.requested_start_at).getTime() + 60 * 60 * 1000);
  const newEnd = new Date(newStart.getTime() + 2 * 60 * 60 * 1000);
  const countered = await manager(`${id}/counter/`, {
    counter_start_at: newStart.toISOString(), counter_end_at: newEnd.toISOString(), counter_rate: '6500.00',
  });
  expect(countered.status()).toBe(200);
  await wake(page);
  await expect(row).toContainText('New time and price');
  await expect(row).toContainText(/Proposes 16:00 to 18:00 for R\s6\s500\./);

  await row.getByRole('button', { name: `Accept both, ${VENUE}` }).click();
  await panel.getByRole('button', { name: "Keep the event's time" }).click();
  await expect(row).toContainText('Accepted, hold needed');
  await expect(row).toContainText(/Agreed R\s6\s500, 16:00 to 18:00/);
  await expect(panel.getByText('1 accepted. Hold the slot so it becomes a booking.')).toBeVisible();

  await row.getByRole('button', { name: `Hold slot, ${VENUE}` }).click();
  await expect(row).toContainText('Slot held');
  await expect(panel.getByText('1 accepted.')).toHaveCount(0);

  await row.getByRole('button', { name: `Let go, ${VENUE}` }).click();
  await expect(row).toContainText('Hold ended');
  await row.getByRole('button', { name: `Hold again, ${VENUE}` }).click();
  await expect(row).toContainText('Slot held');
});

test('rejecting a new time declines the request', async ({ page, request }) => {
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 5, 'Saturday', 15);
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, VENUE);
  const manager = await managerApi(request);
  const start = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  expect((await manager(`${id}/counter/`, { counter_start_at: start.toISOString(), counter_end_at: end.toISOString() })).status()).toBe(200);
  await wake(page);
  await row.getByRole('button', { name: `Reject, ${VENUE}` }).click();
  await expect(row).toContainText('Declined');
  await expect(row.getByRole('button', { name: `Request again, ${VENUE}` })).toBeEnabled();
});

test('Hold all holds each accepted venue on its own, and letting go frees only one', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 6, 'Sunday', 15);
  await panel.getByRole('button', { name: /^Where/ }).click();
  const first = await requestVenue(page, panel, VENUE);
  const second = await requestVenue(page, panel, 'E2E Venue Annex');
  const manager = await managerApi(request);
  expect((await manager(`${first.id}/approve/`)).status()).toBe(200);
  expect((await manager(`${second.id}/approve/`)).status()).toBe(200);
  await wake(page);
  await panel.getByRole('button', { name: 'Hold all 2' }).click();
  await expect(first.row).toContainText('Slot held');
  await expect(second.row).toContainText('Slot held');

  await first.row.getByRole('button', { name: `Let go, ${VENUE}` }).click();
  await expect(first.row).toContainText('Hold ended');
  await expect(second.row).toContainText('Slot held');
});

test('a held venue that requires a deposit says it will not be booked', async ({ page, request }) => {
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 0, 'Monday', 16);
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, 'E2E Deposit Hall');
  const manager = await managerApi(request);
  expect((await manager(`${id}/approve/`)).status()).toBe(200);
  await wake(page);
  await row.getByRole('button', { name: 'Hold slot, E2E Deposit Hall' }).click();
  await expect(row).toContainText('Held, deposit needed');
  await expect(row).toContainText('publishing will not book them');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/desktop-deposit.png` });
});

async function publishFromReview(page: Page, panel: ReturnType<Page['getByRole']>) {
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  return { review, publish: async () => {
    const answer = page.waitForResponse((r) => r.url().endsWith('/publish/'));
    await review.getByRole('button', { name: 'Publish now' }).click();
    const response = await answer;
    expect(response.status()).toBe(200);
    await expect(panel.getByText('You are editing a live event')).toBeVisible();
    return (await response.json()).published_event_id as number;
  } };
}

async function bookingsFor(page: Page, eventId: number) {
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access);
  const response = await page.request.get(`http://127.0.0.1:8000/api/scheduling/bookings/?event=${eventId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await response.json();
  return (Array.isArray(body) ? body : body.results) as { status: string; attendee_count: number; event: number }[];
}

test('a held venue becomes one confirmed booking for 200 guests', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 1, 'Tuesday', 18, '200');
  await panel.getByLabel('Description').fill('A full house.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, VENUE);
  expect((await (await managerApi(request))(`${id}/approve/`)).status()).toBe(200);
  await wake(page);
  await row.getByRole('button', { name: `Hold slot, ${VENUE}` }).click();
  await expect(row).toContainText('Slot held');

  const { review, publish } = await publishFromReview(page, panel);
  await expect(review.locator(`[data-review-provider="${VENUE}"]`)).toContainText('Becomes a booking when you publish.');
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/desktop-review-venue.png` });
  const eventId = await publish();

  await expect(row).toContainText('Booked');
  const bookings = await bookingsFor(page, eventId);
  expect(bookings).toHaveLength(1);
  expect(bookings[0]).toMatchObject({ status: 'confirmed', attendee_count: 200, event: eventId });
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/desktop-venue-booked.png` });
});

test('an accepted venue with no hold is warned about, then booked after going live', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 2, 'Wednesday', 19);
  await panel.getByLabel('Description').fill('Held after publishing.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, VENUE);
  expect((await (await managerApi(request))(`${id}/approve/`)).status()).toBe(200);
  await wake(page);
  await expect(row).toContainText('Accepted, hold needed');

  const { review, publish } = await publishFromReview(page, panel);
  await expect(review.getByText('1 accepted provider has no hold and will not be booked if you publish now.')).toBeVisible();
  await expect(review.locator(`[data-review-provider="${VENUE}"]`)).toContainText('Will not be booked. Hold the slot first.');
  const eventId = await publish();
  await expect(row).toContainText('Accepted, hold needed');
  expect(await bookingsFor(page, eventId)).toHaveLength(0);

  await row.getByRole('button', { name: `Hold slot, ${VENUE}` }).click();
  await expect(row).toContainText('Slot held');
  await panel.getByRole('button', { name: 'Book held provider' }).click();
  await expect(row).toContainText('Booked');
  const bookings = await bookingsFor(page, eventId);
  expect(bookings).toHaveLength(1);
  expect(bookings[0].status).toBe('confirmed');
});

test('a held venue needing a deposit is not booked at publish', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 3, 'Thursday', 19);
  await panel.getByLabel('Description').fill('Deposit venue.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, 'E2E Deposit Hall');
  expect((await (await managerApi(request))(`${id}/approve/`)).status()).toBe(200);
  await wake(page);
  await row.getByRole('button', { name: 'Hold slot, E2E Deposit Hall' }).click();
  await expect(row).toContainText('Held, deposit needed');

  const { review, publish } = await publishFromReview(page, panel);
  await expect(review.getByText('1 held provider requires a deposit and will not be booked if you publish now.')).toBeVisible();
  const eventId = await publish();
  expect(await bookingsFor(page, eventId)).toHaveLength(0);
  await expect(row).not.toContainText('Booked');
});

test('a venue still waiting at publish is booked when its manager accepts', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 4, 'Friday', 19);
  await panel.getByLabel('Description').fill('Accepted after going live.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, VENUE);
  const { review, publish } = await publishFromReview(page, panel);
  await expect(review.locator(`[data-review-provider="${VENUE}"]`)).toContainText('Still waiting. It can be booked after you publish.');
  const eventId = await publish();
  await expect(row).toContainText('Waiting for reply');

  expect((await (await managerApi(request))(`${id}/approve/`)).status()).toBe(200);
  await wake(page);
  await expect(row).toContainText('Booked');
  expect(await bookingsFor(page, eventId)).toHaveLength(1);
});

const ARTIST = 'E2E Artist';

test('an artist row reads Listed at until the artist accepts, then Agreed', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 0, 'Monday', 17, '120');
  await panel.getByRole('button', { name: /^Artists and Services/ }).click();
  await expect(panel.getByText('Each request asks for 120 guests')).toBeVisible();
  await panel.getByLabel('Search by name, @handle or city').fill(ARTIST);
  const row = panel.locator(`[data-provider="${ARTIST}"]`);
  await expect(row).toContainText(/Listed at R\s8\s500/);

  const sent = page.waitForRequest((r) => r.url().endsWith('/api/scheduling/requests/create/'));
  const { id } = await requestVenue(page, panel, ARTIST);
  expect((await sent).postDataJSON().attendee_count).toBe(120);
  await expect(panel.getByLabel('Address', { exact: true })).toHaveCount(0);

  expect((await (await managerApi(request, 'e2e-artist'))(`${id}/approve/`)).status()).toBe(200);
  await wake(page);
  await expect(row).toContainText(/Agreed R\s8\s500/);
  await expect(row).not.toContainText('Listed at');
  await expect(panel.getByRole('button', { name: /^Artists and Services/ })).toHaveAttribute('aria-expanded', 'true');
});

test('a phone row keeps the provider name readable with three buttons', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 390, 844);
  const { panel } = await newDraftInPanel(page, 5, 'Saturday', 17);
  await panel.getByRole('button', { name: /^Where/ }).click();
  const { row, id } = await requestVenue(page, panel, VENUE);
  const start = new Date(Date.now() + 50 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  expect((await (await managerApi(request))(`${id}/counter/`, {
    counter_start_at: start.toISOString(), counter_end_at: end.toISOString(),
  })).status()).toBe(200);
  await wake(page);
  await expect(row.getByRole('button', { name: `Accept new time, ${VENUE}` })).toBeVisible();
  const name = await row.getByText(VENUE, { exact: true }).boundingBox();
  expect(name!.height, 'the name stays on one line').toBeLessThan(30);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/phone-row-three-buttons.png` });
});

test('a live event never says before publishing, and a deposit venue leaves the Hold count', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 6, 'Sunday', 17);
  await panel.getByLabel('Description').fill('Wording after going live.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  const plain = await requestVenue(page, panel, VENUE);
  const deposit = await requestVenue(page, panel, 'E2E Deposit Hall');
  const manager = await managerApi(request);
  expect((await manager(`${plain.id}/approve/`)).status()).toBe(200);
  expect((await manager(`${deposit.id}/approve/`)).status()).toBe(200);
  await wake(page);
  await expect(plain.row).toContainText('Accepted, hold needed');
  await expect(deposit.row).toContainText('publishing will not book them');
  await expect(panel.getByText('1 accepted. Hold the slot so it becomes a booking.')).toBeVisible();

  const { publish } = await publishFromReview(page, panel);
  await publish();
  await expect(plain.row).toContainText('Hold this slot so it becomes a booking.');
  await expect(deposit.row).toContainText('so they cannot be booked');
  await expect(deposit.row.getByRole('button', { name: /Hold/ })).toHaveCount(0);
  await expect(panel.getByText(/before publishing/)).toHaveCount(0);
});

test('address suggestions leave out unapproved locations', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 2, 'Wednesday', 17);
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('Metro Gardens');
  const listed = panel.getByRole('group', { name: 'Listed venues' }).getByRole('button', { name: /Metro Gardens/ });
  await expect(listed).toHaveCount(1);
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

for (const screen of WIDTHS) {
  test(`an artist row shows a real photo or initials on ${screen.name}`, async ({ page }) => {
    await page.route('**/media/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
    await openWorkspace(page, screen.width, screen.height);
    const { panel } = await newDraftInPanel(page, 1, 'Tuesday', 20);
    await panel.getByRole('button', { name: /^Artists and Services/ }).click();

    await panel.getByLabel('Search by name, @handle or city').fill(ARTIST);
    const noPhoto = panel.locator(`[data-provider="${ARTIST}"]`);
    await expect(noPhoto.locator('img')).toHaveCount(0);
    await expect(noPhoto.getByText('EA', { exact: true })).toBeVisible();

    await panel.getByLabel('Search by name, @handle or city').fill('Blxckie');
    const withPhoto = panel.locator('[data-provider="Blxckie"]').filter({ has: page.locator('img') }).first();
    await withPhoto.scrollIntoViewIfNeeded();
    const image = withPhoto.locator('img');
    await expect(image).toHaveAttribute('alt', '');
    await expect(image).toHaveAttribute('loading', 'lazy');
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    const look = await image.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { width: box.width, height: box.height, fit: getComputedStyle(el).objectFit };
    });
    expect(look).toEqual({ width: 40, height: 40, fit: 'cover' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${screen.name}-artist-faces.png` });
  });
}

test('a photo that fails to load falls back to initials', async ({ page }) => {
  await page.route('**/media/**', (route) => route.fulfill({ status: 404, body: '' }));
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 3, 'Thursday', 20);
  await panel.getByRole('button', { name: /^Artists and Services/ }).click();
  await panel.getByLabel('Search by name, @handle or city').fill('Blxckie');
  const rows = panel.locator('[data-provider="Blxckie"]');
  await rows.first().scrollIntoViewIfNeeded();
  await expect(rows.first().locator('img')).toHaveCount(0);
  await expect(rows.first().getByText('B', { exact: true })).toBeVisible();
});

test('a row names what the provider changed', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 2, 'Wednesday', 20);
  await panel.getByRole('button', { name: /^Artists and Services/ }).click();
  const { row, id } = await requestVenue(page, panel, ARTIST);
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access);
  const asked = await (await page.request.get(`http://127.0.0.1:8000/api/scheduling/requests/${id}/`, {
    headers: { Authorization: `Bearer ${token}` },
  })).json();
  expect((await (await managerApi(request, 'e2e-artist'))(`${id}/counter/`, {
    counter_start_at: asked.requested_start_at, counter_end_at: asked.requested_end_at, counter_rate: '6500.00',
  })).status()).toBe(200);
  await wake(page);
  await expect(row).toContainText('New price proposed');
  await expect(row.getByRole('button', { name: `Accept new price, ${ARTIST}` })).toBeVisible();
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  await expect(review.locator(`[data-review-provider="${ARTIST}"]`)).toContainText('Needs your reply to the new price.');
});

test('on a phone one button stays beside the name and several stack under it', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 390, 844);
  const { panel } = await newDraftInPanel(page, 4, 'Friday', 20);
  await panel.getByRole('button', { name: /^Artists and Services/ }).click();
  await panel.getByRole('tab', { name: 'Services', exact: true }).click();
  const single = panel.locator('[data-provider="E2E Caterer"]');
  await single.scrollIntoViewIfNeeded();
  const name = (await single.getByText('E2E Caterer', { exact: true }).boundingBox())!;
  const button = (await single.getByRole('button', { name: 'Request, E2E Caterer' }).boundingBox())!;
  expect(button.x, 'one button sits to the right of the name').toBeGreaterThan(name.x + name.width - 1);
  expect(Math.abs((button.y + button.height / 2) - (name.y + name.height / 2))).toBeLessThan(16);
  await panel.getByRole('tab', { name: 'Artists', exact: true }).click();

  const { row, id } = await requestVenue(page, panel, ARTIST);
  const start = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  expect((await (await managerApi(request, 'e2e-artist'))(`${id}/counter/`, {
    counter_start_at: start.toISOString(), counter_end_at: end.toISOString(),
  })).status()).toBe(200);
  await wake(page);
  const accept = row.getByRole('button', { name: `Accept new time, ${ARTIST}` });
  await expect(accept).toBeVisible();
  const artistName = (await row.getByText(ARTIST, { exact: true }).boundingBox())!;
  const stacked = (await accept.boundingBox())!;
  expect(stacked.y, 'several buttons sit under the name').toBeGreaterThan(artistName.y + artistName.height);
});

test('the review warns when an agreed time falls outside the event, and names the price', async ({ page, request }) => {
  test.setTimeout(60_000);
  await openWorkspace(page, 1280, 800);
  const { panel } = await newDraftInPanel(page, 6, 'Sunday', 20);
  await panel.getByLabel('Description').fill('A time outside the event.');
  await panel.getByRole('button', { name: /^Where/ }).click();
  await panel.getByLabel('Address', { exact: true }).fill('12 Main Road, Sandton');
  await panel.getByLabel('Province').selectOption('Gauteng');
  await panel.getByRole('button', { name: /^Artists and Services/ }).click();
  const { row, id } = await requestVenue(page, panel, ARTIST);
  const token = await page.evaluate(() => JSON.parse(localStorage.getItem('tokens') || '{}').access);
  const asked = await (await page.request.get(`http://127.0.0.1:8000/api/scheduling/requests/${id}/`, {
    headers: { Authorization: `Bearer ${token}` },
  })).json();
  const start = new Date(new Date(asked.requested_start_at).getTime() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  expect((await (await managerApi(request, 'e2e-artist'))(`${id}/counter/`, {
    counter_start_at: start.toISOString(), counter_end_at: end.toISOString(),
  })).status()).toBe(200);
  await wake(page);
  await row.getByRole('button', { name: `Accept new time, ${ARTIST}` }).click();
  await panel.getByRole('button', { name: "Keep the event's time" }).click();
  await row.getByRole('button', { name: `Hold slot, ${ARTIST}` }).click();
  await expect(row).toContainText('Slot held');

  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const review = panel.getByRole('dialog', { name: 'Ready to publish?' });
  const line = review.locator(`[data-review-provider="${ARTIST}"]`);
  await expect(line).toContainText(/Becomes a booking at 21:00 to 22:00 for R\s8\s500\./);
  await expect(line).toContainText("Agreed 21:00 to 22:00, outside your event's 20:00 to 21:00");
  await expect(review.getByRole('button', { name: 'Publish now' }), 'the warning does not block publishing').toBeEnabled();
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/desktop-review-outside.png` });
  await line.getByRole('button', { name: `Change event time, ${ARTIST}` }).click();
  await expect(review).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /^When and guests/ })).toHaveAttribute('aria-expanded', 'true');

  await panel.getByRole('button', { name: 'Review and publish' }).click();
  const answer = page.waitForResponse((r) => r.url().endsWith('/publish/'));
  await panel.getByRole('dialog', { name: 'Ready to publish?' }).getByRole('button', { name: 'Publish now' }).click();
  expect((await answer).status(), 'the warning does not block publishing').toBe(200);
});

test('a past hour cannot be picked', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await page.getByRole('button', { name: 'Previous week' }).click();
  await expect(page.getByRole('button', { name: 'Previous week' })).toBeDisabled();
  await page.evaluate(() => {
    const past = document.querySelector<HTMLElement>('[data-slot][aria-disabled="true"]');
    past?.click();
  });
  await expect(page.getByRole('dialog', { name: /New event/ })).toHaveCount(0);
});

test('an address-only venue explains that no booking request will be sent', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await goToFreeWeek(page, 2, 18);
  await page.route('**/api/locations/search/**', (route) => route.fulfill({
    json: [{ id: 987654, name: 'FNB Stadium', address: 'Soweto, Gauteng', is_approved: true }],
  }));
  await page.getByRole('button', { name: 'Add an event on Wednesday at 18:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event, Wed/ });
  await popover.getByLabel('Event name').fill('Address-only venue');
  await popover.getByLabel('Expected guests').fill('120');
  await popover.getByRole('button', { name: 'Continue' }).click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await panel.getByRole('button', { name: 'Next: Where' }).click();
  await panel.getByLabel('Address', { exact: true }).fill('FNB');
  const suggestion = panel.getByRole('button', { name: /FNB Stadium.*Cannot be booked on Attica/ });
  await expect(suggestion).toContainText('Only fills in the address.');
  await suggestion.click();
  await expect(panel.getByLabel('Address', { exact: true })).toHaveValue(/FNB Stadium/);
  await expect(panel.getByText('No request will be sent to FNB Stadium. Choose from the venues listed for booking below to send a request.')).toBeVisible();
  await panel.getByLabel('Address', { exact: true }).fill('My own address');
  await expect(panel.getByText(/No request will be sent to FNB Stadium/)).toHaveCount(0);
});
