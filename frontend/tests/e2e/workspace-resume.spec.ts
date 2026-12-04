import { test, expect, type Page } from '@playwright/test';

/*
 * Opening one saved draft in the create workspace from /events/new?draft=<id>, reached from
 * My work's Continue editing and Add providers. Every API route is answered here with synthetic
 * data, so this spec writes nothing anywhere. Times are read in Johannesburg (UTC+2, no DST).
 */

type Answer = { status: number; body?: unknown };
const ok = (body: unknown): Answer => ({ status: 200, body });

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const FAKE_TOKEN = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
  user_id: 1,
  exp: Math.floor(Date.now() / 1000) + 60 * 60,
})}.signature`;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n: number) => String(n).padStart(2, '0');

/** A Johannesburg day some days from today, with its UTC moment at a local hour. */
function sastDay(daysAhead: number, hour: number) {
  const here = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const day = new Date(Date.UTC(here.getUTCFullYear(), here.getUTCMonth(), here.getUTCDate() + daysAhead));
  const key = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
  const at = (localHour: number) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), localHour - 2)).toISOString();
  return { key, start: at(hour), end: at(hour + 4), dayLabel: `${DAY_NAMES[day.getUTCDay()]} ${day.getUTCDate()}` };
}

// Three weeks out, so the draft is never on the week the workspace opens to by default.
const WHEN = sastDay(21, 18);

/** A draft as EventDraftSerializer returns it. Its description is missing, so it opens on About. */
function savedDraft(id: number, name: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    organizer_id: 1,
    status: 'draft',
    current_step: 'step3/artists',
    data: {
      steps: {
        step1: {
          name, guest_count: 80, date: WHEN.key, start_date: WHEN.start, start_time: WHEN.start,
          end_date: WHEN.end, end_time: '22:00', region: 'Gauteng',
        },
        step4: { location: { entered: '1 Sample Road, Sandton', address: '1 Sample Road, Sandton, Gauteng' } },
        step5: { base_price: 150, currency: 'ZAR', max_tickets_per_buyer: 10, refund_policy: 'full', custom_policy: null, is_seated: false, is_age_restricted: false, access_type: 'public' },
      },
    },
    assets: [],
    created_at: '2026-11-20T10:00:00Z',
    updated_at: '2026-11-20T10:00:00Z',
    published_at: null,
    ...overrides,
  };
}

const DRAFT_7 = savedDraft(7, 'Garden Party Fundraiser');
const UNDATED_8 = savedDraft(8, 'Undated Planning Draft', {
  data: { steps: { step1: { name: 'Undated Planning Draft', guest_count: null }, step5: DRAFT_7.data.steps.step5 } },
});

// The My work summary for the same draft, with exactly the fields the summary API returns.
const SUMMARY_7 = {
  id: 7, name: 'Garden Party Fundraiser', status: 'draft', record_type: 'draft', is_draft: true,
  lifecycle_state: 'draft', current_step: 'step3/artists', readiness_state: 'in_progress', organizer_id: 1, published_at: null,
  scheduled_date: WHEN.key, scheduled_start_at: WHEN.start, scheduled_end_at: WHEN.end, published_event_id: null,
  guest_count: 80, reserved_ticket_count: null,
  updated_at: '2026-11-20T10:00:00Z', created_at: '2026-11-20T10:00:00Z',
};

type Api = { drafts: Answer; calls: string[] };

async function openApp(page: Page, path: string, api: Api) {
  await page.addInitScript((token) => {
    localStorage.setItem('tokens', JSON.stringify({ access: token, refresh: token }));
    localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
  }, FAKE_TOKEN);
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const sent = route.request();
    const url = new URL(sent.url());
    const method = sent.method();
    api.calls.push(`${method} ${url.pathname}${url.search}`);
    let answer: Answer = ok([]);
    if (url.pathname === '/api/accounts/me/') answer = ok({ id: 1, username: 'mock-organizer', roles: ['EVENT_ORGANIZER'] });
    else if (url.pathname === '/api/events/my-events/') answer = ok({ drafts: [SUMMARY_7], published: [] });
    else if (url.pathname === '/api/events/event-drafts/' && method === 'GET') answer = api.drafts;
    else if (/^\/api\/events\/event-drafts\/\d+\/run-of-show\/$/.test(url.pathname)) {
      answer = ok({ id: null, parent: { type: 'event_draft', id: 7 }, schema_version: 1, revision: 0, timezone: null, items: [], template_applied: null, updated_at: null, warnings: [] });
    } else if (url.pathname === '/api/events/event-drafts/7/') answer = ok(DRAFT_7);
    try {
      await route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body ?? {}) });
    } catch {
      // React's development double-mount aborts its first requests; those need no answer.
    }
  });
  await page.goto(path);
}

const freshApi = (drafts: Answer = ok([DRAFT_7, UNDATED_8])): Api => ({ drafts, calls: [] });
const panel = (page: Page) => page.getByRole('complementary', { name: 'Event details' });
const section = (page: Page, title: string) => panel(page).getByRole('button', { name: new RegExp(`^${title}`) });
const notice = (page: Page) => page.getByRole('alert').filter({ hasText: /link/ });

test.use({ timezoneId: 'Africa/Johannesburg' });
test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1280, height: 800 }); });

test.describe('workspace resume link', () => {
  test('Continue editing in My work opens that exact draft on its own week, with Run of show reachable', async ({ page }) => {
    const api = freshApi();
    await openApp(page, '/my-events?event=draft-7', api);

    const myWorkDetail = page.getByRole('complementary', { name: 'Event details' });
    await expect(myWorkDetail).toContainText('Garden Party Fundraiser');
    await expect(myWorkDetail).toContainText('80 guests');
    await myWorkDetail.getByRole('link', { name: 'Continue editing' }).click();

    await expect(page).toHaveURL(/\/events\/new\?draft=7$/);
    await expect(panel(page).getByLabel('Event name')).toHaveValue('Garden Party Fundraiser');
    // No section asked for, so the first one still missing something opens: the description.
    await expect(section(page, 'About the event')).toHaveAttribute('aria-expanded', 'true');

    // The calendar moved to the draft's week and marks its block as the selected one.
    const block = page.locator('[data-block="7"]');
    await expect(block).toBeVisible();
    await expect(block).toHaveClass(/ring-2/);
    await expect(page.getByRole('button', { name: WHEN.dayLabel, exact: true })).toBeVisible();
    await expect(page.locator('[data-resume-notice]')).toHaveCount(0);

    // Found in the owner's own list; no record was fetched by the id in the address.
    expect(api.calls).toContain('GET /api/events/event-drafts/?mine=1');
    expect(api.calls.filter((call) => call.startsWith('GET /api/events/event-drafts/7/') && !call.includes('run-of-show'))).toEqual([]);
    expect(api.calls.some((call) => call.startsWith('GET /api/events/events/'))).toBe(false);

    await panel(page).getByRole('button', { name: 'Run of show' }).click();
    const dialog = page.getByRole('dialog', { name: /Run of show/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('No run of show yet.')).toBeVisible();
  });

  test('Add providers opens the Artists and Services section, and section names fall back safely', async ({ page }) => {
    const api = freshApi();
    await openApp(page, '/my-events?event=draft-7', api);
    await page.getByRole('complementary', { name: 'Event details' }).getByRole('link', { name: 'Add providers' }).click();
    await expect(page).toHaveURL(/\/events\/new\?draft=7&section=people$/);
    await expect(section(page, 'Artists and Services')).toHaveAttribute('aria-expanded', 'true');

    // The name a link may use for the same section.
    await page.goto('/events/new?draft=7&section=artists');
    await expect(section(page, 'Artists and Services')).toHaveAttribute('aria-expanded', 'true');

    await page.goto('/events/new?draft=7&section=tickets');
    await expect(section(page, 'Tickets')).toHaveAttribute('aria-expanded', 'true');

    // A legacy wizard step or nonsense is not a section: the draft still opens, on what it needs.
    for (const legacy of ['step3', 'step99', 'review', '%3Cscript%3E', '']) {
      await page.goto(`/events/new?draft=7&section=${legacy}`);
      await expect(panel(page).getByLabel('Event name')).toHaveValue('Garden Party Fundraiser');
      await expect(section(page, 'About the event')).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('[data-resume-notice]')).toHaveCount(0);
    }
  });

  test('a draft not among the owner\'s saved events is reported, and nothing else is opened in its place', async ({ page }) => {
    const api = freshApi();
    await openApp(page, '/events/new?draft=4242', api);

    await expect(notice(page)).toContainText('The event in this link is not one of your saved events.');
    await expect(panel(page)).toHaveCount(0);
    // The calendar is still usable: this week, with nothing selected.
    await expect(page.locator('[data-block="7"]')).toHaveCount(0);
    expect(api.calls.some((call) => call.startsWith('GET /api/events/event-drafts/4242/'))).toBe(false);

    await notice(page).getByRole('button', { name: 'Dismiss' }).click();
    await expect(notice(page)).toHaveCount(0);
  });

  test('an address that names no usable draft id says so without asking the server for it', async ({ page }) => {
    const api = freshApi();
    for (const bad of ['abc', '0', '-7', '7.5', '07', '1e3', '99999999999999999999', '']) {
      await openApp(page, `/events/new?draft=${bad}`, api);
      await expect(notice(page), `draft=${bad}`).toContainText('This link does not name a saved event');
      await expect(panel(page)).toHaveCount(0);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
    expect(api.calls.some((call) => /\/api\/events\/event-drafts\/[^?]/.test(call))).toBe(false);
  });

  test('when the saved drafts fail to load, the link says it could not be opened', async ({ page }) => {
    await openApp(page, '/events/new?draft=7', freshApi({ status: 500, body: { detail: 'Server error' } }));
    await expect(notice(page)).toContainText('could not be opened, because your saved events did not load');
    await expect(panel(page)).toHaveCount(0);
  });

  test('a draft with no date opens and says it is not on the calendar', async ({ page }) => {
    await openApp(page, '/events/new?draft=8', freshApi());
    await expect(panel(page).getByLabel('Event name')).toHaveValue('Undated Planning Draft');
    await expect(section(page, 'When and guests')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('status').filter({ hasText: 'This event has no date yet' })).toBeVisible();
  });

  test('on a phone the draft opens on its own day', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openApp(page, '/events/new?draft=7', freshApi());
    await expect(panel(page).getByLabel('Event name')).toHaveValue('Garden Party Fundraiser');
    await panel(page).getByRole('button', { name: 'Close event details' }).click();
    await expect(page.getByRole('button', { name: WHEN.dayLabel, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-block="7"]')).toBeVisible();
  });

  test('Create event in the header still starts a new event from a resumed draft', async ({ page }) => {
    await openApp(page, '/events/new?draft=7', freshApi());
    await expect(panel(page).getByLabel('Event name')).toHaveValue('Garden Party Fundraiser');

    const create = page.locator('nav.navbar-atmosphere').getByRole('link', { name: 'Create event' }).filter({ visible: true });
    await create.click();
    await expect(page).toHaveURL(/\/events\/new$/);
    await expect(panel(page)).toHaveCount(0);
    await expect(page.locator('[data-resume-notice]')).toHaveCount(0);
  });
});
