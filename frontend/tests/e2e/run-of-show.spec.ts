import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

// The draft list and the run-of-show endpoint are both answered here with synthetic data,
// so this spec needs the seeded login only. It creates no draft and writes nothing to the
// database. Any non-GET call to /api/scheduling/ is recorded and must stay at zero.

const DRAFT_ID = 990001;
const pad = (n: number) => String(n).padStart(2, '0');

function syntheticDraft() {
  const today = new Date();
  const day = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const start = new Date(`${day}T20:00:00`).toISOString();
  return {
    id: DRAFT_ID,
    status: 'draft',
    current_step: 'step1',
    data: {
      steps: {
        step1: { name: 'Sample Night Concert', guest_count: 80, date: day, start_date: start, start_time: start, end_date: new Date(`${day}T23:00:00`).toISOString(), end_time: '23:00' },
        step5: { price: 0, max_tickets: 4, refund: 'full' },
      },
    },
  };
}

type Schedule = {
  id: number | null; parent: { type: string; id: number }; schema_version: number; revision: number;
  timezone: string | null; items: any[]; template_applied: any; updated_at: string | null; warnings: any[];
};

async function fakeBackend(page: Page) {
  const draft = syntheticDraft();
  const server: { schedule: Schedule; puts: any[]; bookingWrites: string[]; failNextSave: boolean } = {
    schedule: { id: null, parent: { type: 'event_draft', id: DRAFT_ID }, schema_version: 1, revision: 0, timezone: null, items: [], template_applied: null, updated_at: null, warnings: [] },
    puts: [],
    bookingWrites: [],
    failNextSave: false,
  };
  page.on('request', (request) => {
    if (request.url().includes('/api/scheduling/') && request.method() !== 'GET') server.bookingWrites.push(`${request.method()} ${request.url()}`);
  });
  await page.route((url) => url.pathname === '/api/events/event-drafts/' && url.searchParams.get('mine') === '1', (route) => (
    route.fulfill({ json: [draft] })
  ));
  await page.route(`**/api/events/event-drafts/${DRAFT_ID}/`, (route) => route.fulfill({ json: draft }));
  await page.route(`**/api/events/event-drafts/${DRAFT_ID}/run-of-show/`, async (route) => {
    const request = route.request();
    if (request.method() === 'GET') return route.fulfill({ json: server.schedule, headers: { 'Cache-Control': 'private, no-store' } });
    const body = request.postDataJSON();
    server.puts.push(body);
    if (server.failNextSave) {
      server.failNextSave = false;
      return route.abort('failed');
    }
    if (body.expected_revision !== server.schedule.revision) {
      return route.fulfill({ status: 409, json: { error: { code: 'revision_conflict', current_revision: server.schedule.revision } } });
    }
    server.schedule = {
      ...server.schedule,
      id: server.schedule.id ?? 1,
      revision: server.schedule.revision + 1,
      timezone: server.schedule.timezone ?? body.timezone,
      items: body.items,
      template_applied: 'template_applied' in body ? body.template_applied : server.schedule.template_applied,
      updated_at: new Date().toISOString(),
    };
    return route.fulfill({ json: server.schedule });
  });
  return server;
}

async function openRunOfShow(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(E2E_ORGANIZER.username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/events/new');
  await page.locator(`[data-block="${DRAFT_ID}"]`).click();
  await page.getByRole('complementary', { name: 'Event details' }).getByRole('button', { name: 'Run of show' }).click();
  const dialog = page.getByRole('dialog', { name: /Run of show/ });
  await expect(dialog).toBeVisible();
  return dialog;
}

test('template preview discards without saving, then saves, reloads and recovers from a conflict', async ({ page }) => {
  const server = await fakeBackend(page);
  const dialog = await openRunOfShow(page);
  await expect(dialog.getByText('No run of show yet.')).toBeVisible();

  await dialog.getByRole('button', { name: 'Start from concert template' }).click();
  await expect(dialog.getByRole('list', { name: 'Rows, in running order' }).getByRole('listitem')).toHaveCount(4);
  await dialog.getByRole('button', { name: 'Discard changes' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click();
  await expect(dialog.getByText('No run of show yet.')).toBeVisible();
  expect(server.puts).toHaveLength(0);

  await dialog.getByRole('button', { name: 'Start from workshop template' }).click();
  await dialog.getByLabel('Time zone').selectOption('Africa/Johannesburg');
  await dialog.getByLabel('Start day').fill('2026-12-03');
  await dialog.getByLabel('Start time').fill('09:00');
  await dialog.getByLabel('End time').fill('09:15');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Run of show saved.', { exact: true }).and(dialog.locator('span'))).toBeVisible();

  const first = server.puts[0];
  expect(first.expected_revision).toBe(0);
  expect(first.timezone).toBe('Africa/Johannesburg');
  expect(first.template_applied).toEqual({ key: 'workshop', version: 1 });
  expect(first.items).toHaveLength(4);
  expect(first.items[0]).toMatchObject({ title: 'Welcome', starts_at: '2026-12-03T09:00:00+02:00', ends_at: '2026-12-03T09:15:00+02:00', setlist: [] });
  expect(first.items[1]).toMatchObject({ starts_at: null, ends_at: null });

  // Someone saves from another device, so this page's revision is now stale.
  server.schedule = { ...server.schedule, revision: server.schedule.revision + 1, items: server.schedule.items.slice(1) };
  await dialog.getByRole('button', { name: /^2\. Session/ }).click();
  await dialog.getByLabel('Title').fill('Budgeting basics');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByRole('alert').filter({ hasText: 'A newer version was saved' })).toBeVisible();
  await expect(dialog.getByLabel('Title')).toHaveValue('Budgeting basics');

  await dialog.getByRole('button', { name: 'Review newer version' }).click();
  await expect(dialog.getByText('Welcome: only in your edits')).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep my edits' }).click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByText('Run of show saved.', { exact: true }).and(dialog.locator('span'))).toBeVisible();
  const last = server.puts[server.puts.length - 1];
  expect(last.expected_revision).toBe(2);
  expect(last).not.toHaveProperty('template_applied');
  expect(last.items.map((item: any) => item.title)).toContain('Budgeting basics');

  // Reload: a fresh dialog shows the saved rows with the frozen zone.
  await dialog.getByRole('button', { name: 'Close run of show' }).click();
  await page.getByRole('complementary', { name: 'Event details' }).getByRole('button', { name: 'Run of show' }).click();
  await expect(dialog.getByText('All times are in Africa/Johannesburg.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /^1\. Welcome, Thu 3 Dec, 09:00 to 09:15/ })).toBeVisible();

  expect(server.bookingWrites).toEqual([]);
});

test('phone: rows open in a sheet, reorder by button keeps times, and leaving asks first', async ({ page }) => {
  const server = await fakeBackend(page);
  const dialog = await openRunOfShow(page);
  await page.setViewportSize({ width: 390, height: 844 });

  await dialog.getByRole('button', { name: 'Start from concert template' }).click();
  await dialog.getByRole('button', { name: /^2\. First set/ }).click();
  await expect(dialog.getByRole('heading', { name: /Row 2 of 4: First set/ })).toBeVisible();
  await dialog.getByLabel('Performer (optional)').fill('Sample Live Band');
  await dialog.getByRole('button', { name: '+ Add track' }).click();
  await expect(dialog.getByLabel('Track 1', { exact: true })).toBeFocused();
  await dialog.getByLabel('Track 1', { exact: true }).fill('Opening song');
  await dialog.getByRole('button', { name: 'Move down' }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog.getByRole('button', { name: /^3\. First set/ })).toBeFocused();

  await page.keyboard.press('Alt+ArrowUp');
  await expect(dialog.getByRole('button', { name: /^2\. First set/ })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(dialog).toBeVisible();
  expect(server.puts).toHaveLength(0);
  expect(server.bookingWrites).toEqual([]);
});

test('an interrupted save retains edits and retries the same schedule', async ({ page }) => {
  const server = await fakeBackend(page);
  const dialog = await openRunOfShow(page);
  await dialog.getByRole('button', { name: 'Start from workshop template' }).click();
  await dialog.getByLabel('Time zone').selectOption('Africa/Johannesburg');
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.getByRole('button', { name: /^1\. Welcome/ }).click();
  await dialog.getByLabel('Start day', { exact: true }).fill('2027-02-20');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByLabel('Start day', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByLabel('Start day', { exact: true })).toHaveAccessibleDescription(/Fill in the start and end/);
  await dialog.getByRole('button', { name: 'Clear the time', exact: true }).click();
  await dialog.getByLabel('Title', { exact: true }).fill('Welcome and introductions');
  server.failNextSave = true;
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Your edits are still here.');
  await expect(dialog.getByRole('heading', { name: /Row 1 of 4/ })).toBeVisible();
  await expect(dialog.getByLabel('Title', { exact: true })).toHaveValue('Welcome and introductions');
  expect(server.schedule.revision).toBe(0);
  await dialog.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(dialog.getByText('Run of show saved.', { exact: true }).and(dialog.locator('span'))).toBeVisible();
  expect(server.puts).toHaveLength(2);
  expect(server.puts[0]).toEqual(server.puts[1]);
  expect(server.schedule.revision).toBe(1);
  expect(server.schedule.items[0].title).toBe('Welcome and introductions');
  expect(server.bookingWrites).toEqual([]);
});
