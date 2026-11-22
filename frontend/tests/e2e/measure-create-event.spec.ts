/**
 * Measures the friction of the create-event wizard: screens, clicks, questions and seconds from
 * the first click on "Get started" to the publish response.
 *
 * This spec writes to whatever database the backend on :8000 is using, so it skips itself unless
 * the harness launches it. Start it with
 * artifacts/results/how-much-friction-event-creation-has/run-measurement.py, which runs the app on
 * a copy of the database and sets MEASURE_OUT.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const OUT = process.env.MEASURE_OUT;
const MODE = (process.env.MEASURE_MODE ?? 'full') as 'full' | 'minimum';
const SCREENSHOT_DIR = process.env.MEASURE_SCREENSHOT_DIR ?? '';
const EVENT_DATE = process.env.MEASURE_EVENT_DATE ?? '2026-11-25';
const VENUE = process.env.MEASURE_VENUE ?? 'Rise Rooftop, Sandton';

const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const SANDTON = {
  place_id: 1,
  lat: '-26.1045525',
  lon: '28.0545147',
  display_name: 'Sandton, City of Johannesburg Metropolitan Municipality, Gauteng, 2146, South Africa',
};

type ClickKind = 'control' | 'field' | 'file-dialog';
type ScreenRecord = {
  screen: string;
  route: string;
  clicks: number;
  clicks_on_controls: number;
  clicks_into_fields: number;
  clicks_in_file_dialog: number;
  questions: string[];
  questions_enforced: string[];
  visible_controls: number;
  visible_fields: number;
  visible_buttons: number;
  visible_control_names: string[];
  controls_covered_by_site_navbar: string[];
  scroll_y_on_arrival: number;
  seconds: number;
};

/** Holds every count. All clicks reach it through count(), and instrumentation time is excluded. */
class Meter {
  screens: ScreenRecord[] = [];
  clickLog: { screen: string; kind: ClickKind; label: string }[] = [];
  routes = new Set<string>();
  private overheadMs = 0;
  private startedAt: number | null = null;
  private screenStartedAt = 0;

  private now() {
    return performance.now() - this.overheadMs;
  }

  /** Runs measuring work whose duration must not count as organizer time. */
  async offClock<T>(work: () => Promise<T>): Promise<T> {
    const began = performance.now();
    try {
      return await work();
    } finally {
      this.overheadMs += performance.now() - began;
    }
  }

  start() {
    this.startedAt = this.now();
    this.screenStartedAt = this.startedAt;
  }

  get current() {
    return this.screens[this.screens.length - 1];
  }

  /** Closes the previous screen's timer at the moment the next screen is ready. */
  reach(
    screen: string,
    route: string,
    controls: { fields: number; buttons: number; names: string[]; coveredByNavbar: string[]; scrollY: number },
  ) {
    const at = this.now();
    if (this.screens.length && this.startedAt !== null) {
      this.current.seconds = (at - this.screenStartedAt) / 1000;
      this.screenStartedAt = at;
    }
    this.routes.add(route);
    this.screens.push({
      screen,
      route,
      clicks: 0,
      clicks_on_controls: 0,
      clicks_into_fields: 0,
      clicks_in_file_dialog: 0,
      questions: [],
      questions_enforced: [],
      visible_controls: controls.fields + controls.buttons,
      visible_fields: controls.fields,
      visible_buttons: controls.buttons,
      visible_control_names: controls.names,
      controls_covered_by_site_navbar: controls.coveredByNavbar,
      scroll_y_on_arrival: controls.scrollY,
      seconds: 0,
    });
  }

  count(label: string, kind: ClickKind = 'control') {
    const screen = this.current;
    screen.clicks += 1;
    if (kind === 'control') screen.clicks_on_controls += 1;
    if (kind === 'field') screen.clicks_into_fields += 1;
    if (kind === 'file-dialog') screen.clicks_in_file_dialog += 1;
    this.clickLog.push({ screen: screen.screen, kind, label });
  }

  question(label: string, enforced: boolean) {
    const screen = this.current;
    if (!screen.questions.includes(label)) screen.questions.push(label);
    if (enforced && !screen.questions_enforced.includes(label)) screen.questions_enforced.push(label);
  }

  finish() {
    if (this.startedAt === null) throw new Error('meter never started');
    const at = this.now();
    this.current.seconds = (at - this.screenStartedAt) / 1000;
    return (at - this.startedAt) / 1000;
  }
}

async function press(meter: Meter, target: Locator, label: string, kind: ClickKind = 'control') {
  await target.click();
  meter.count(label, kind);
}

async function answerField(meter: Meter, target: Locator, value: string, label: string, enforced: boolean) {
  await press(meter, target, `into ${label}`, 'field');
  await target.fill(value);
  meter.question(label, enforced);
}

/** A native select takes two clicks from a person: one to open it and one on the option. */
async function answerSelect(meter: Meter, target: Locator, value: string, label: string, enforced: boolean) {
  await target.selectOption(value);
  meter.count(`open ${label}`);
  meter.count(`choose ${value}`);
  meter.question(label, enforced);
}

/**
 * Counts the wizard's own controls on screen. The site navbar is left out because it is not part of
 * the wizard. A control pinned to the viewport counts only if a click at its centre would reach it.
 */
function countControls(page: Page) {
  return page.evaluate(() => {
    const siteNavbar = document.querySelector('nav.navbar-atmosphere');
    const isDisplayed = (el: Element) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const offCanvas = box.right <= 0 || box.left >= window.innerWidth;
      return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0 && !offCanvas;
    };
    const isPinned = (el: Element) => {
      for (let node: Element | null = el; node; node = node.parentElement) {
        if (getComputedStyle(node).position === 'fixed') return true;
      }
      return false;
    };
    const isUnderNavbar = (el: Element) => {
      if (!siteNavbar || !isPinned(el)) return false;
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return Boolean(hit && siteNavbar.contains(hit));
    };
    const nameOf = (el: Element) => {
      const input = el as HTMLInputElement;
      const text = (el.getAttribute('aria-label') || input.name || input.placeholder || el.textContent || el.tagName)
        .replace(/\s+/g, ' ')
        .trim();
      return text.slice(0, 40);
    };
    const wizardOnly = (selector: string) =>
      [...document.querySelectorAll(selector)].filter((el) => isDisplayed(el) && !siteNavbar?.contains(el));
    const fieldEls = wizardOnly('input:not([type=hidden]), select, textarea');
    const buttonEls = wizardOnly('button, [role=button], [role=switch], [role=checkbox], [role=radio], [role=tab]');
    const fields = fieldEls.filter((el) => !isUnderNavbar(el));
    const buttons = buttonEls.filter((el) => !isUnderNavbar(el));
    const covered = [...fieldEls, ...buttonEls].filter(isUnderNavbar);
    return {
      fields: fields.length,
      buttons: buttons.length,
      names: [...fields, ...buttons].map(nameOf),
      coveredByNavbar: covered.map(nameOf),
      scrollY: Math.round(window.scrollY),
    };
  });
}

async function enter(page: Page, meter: Meter, screen: string, route: string, url: RegExp, ready: Locator) {
  await expect(page).toHaveURL(url, { timeout: 30_000 });
  await expect(ready).toBeVisible({ timeout: 30_000 });
  const controls = await meter.offClock(() => countControls(page));
  meter.reach(screen, route, controls);
  if (SCREENSHOT_DIR) {
    await meter.offClock(async () => {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      const scrollY = await page.evaluate(() => window.scrollY);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(1_200);
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: 1440, height: Math.max(900, Math.min(height, 2600)) });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${screen}.png`) });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.evaluate((y) => window.scrollTo(0, y), scrollY);
      await page.waitForTimeout(200);
    });
  }
}

/** Answers map and geocoding calls with fixed data, and keeps every other outside request off the network. */
async function stubOutsideWorld(page: Page, stubbedHosts: Set<string>) {
  await page.route('**/*', async (route: Route) => {
    const url = new URL(route.request().url());
    if (['localhost', '127.0.0.1'].includes(url.hostname)) return route.continue();
    stubbedHosts.add(url.hostname);
    if (url.hostname === 'nominatim.openstreetmap.org') {
      const body = url.pathname.startsWith('/reverse') ? SANDTON : [SANDTON];
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    const type = route.request().resourceType();
    if (type === 'image') return route.fulfill({ status: 200, contentType: 'image/png', body: TRANSPARENT_PNG });
    if (type === 'stylesheet') return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (type === 'script') return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    return route.fulfill({ status: 204, body: '' });
  });
  await page.addInitScript(() => {
    const deny = (_ok: unknown, fail?: (error: unknown) => void) =>
      fail?.({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: deny,
        watchPosition: (ok: unknown, fail?: (error: unknown) => void) => {
          deny(ok, fail);
          return 0;
        },
        clearWatch: () => undefined,
      },
    });
  });
}

/** The same warm-up before every run: the real login form, then the wizard's first page, then a fixed pause. */
async function warmUp(page: Page) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(E2E_ORGANIZER.username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  const login = page.waitForResponse(
    (r) => r.url().includes('/api/accounts/login/') && r.request().method() === 'POST',
  );
  await page.locator('button[type="submit"]').click();
  expect((await login).status(), 'the fixture organizer must be able to log in').toBe(200);
  await page.waitForFunction(() => Boolean(localStorage.getItem('tokens')));
  await page.goto('/createEvent');
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState('load');
  await page.waitForTimeout(1_000);
}

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });

test.describe('create-event friction', () => {
  test.skip(!OUT, 'Launched only by run-measurement.py, which runs the app on a database copy.');
  test.use({
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Africa/Johannesburg',
    locale: 'en-ZA',
    serviceWorkers: 'block',
  });

  test('one organizer path from Get started to the publish response', async ({ page }) => {
    test.setTimeout(240_000);
    const full = MODE === 'full';
    const meter = new Meter();
    const stubbedHosts = new Set<string>();
    const failed: { method: string; path: string; status: number }[] = [];
    const pageErrors: string[] = [];

    page.on('pageerror', (error) => pageErrors.push(error.message.slice(0, 200)));
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (response.status() >= 400 && ['localhost', '127.0.0.1'].includes(url.hostname)) {
        failed.push({
          method: response.request().method(),
          path: url.pathname.replace(/\/\d+(?=\/|$)/g, '/:id'),
          status: response.status(),
        });
      }
    });

    await stubOutsideWorld(page, stubbedHosts);
    await warmUp(page);
    failed.length = 0;
    pageErrors.length = 0;

    // Create-event landing page.
    await enter(page, meter, 'create-event-splash', '/createEvent', /\/createEvent$/, button(page, 'Get started'));
    meter.start();
    await press(meter, button(page, 'Get started'), 'Get started');

    // Route step1: event details.
    await enter(page, meter, 'step1-event-details', '/listing/:id/step1', /\/listing\/\d+\/step1$/, button(page, /Save & Continue/));
    const draftId = Number(page.url().match(/\/listing\/(\d+)\//)?.[1]);
    const field = (name: string) => page.locator(`[name="${name}"]`);
    await answerField(meter, field('eventName'), 'Friction Measurement Concert', 'event name', true);
    await answerField(meter, field('description'), 'A scripted event used to measure the wizard.', 'description', true);
    await answerSelect(meter, field('region'), 'Gauteng', 'region', true);
    if (full) {
      await answerField(meter, field('theme'), 'Rooftop', 'theme', false);
      await answerField(meter, field('capacity'), '250', 'expected capacity', false);
    }
    await answerField(meter, field('startDate'), EVENT_DATE, 'start date', true);
    await answerField(meter, field('startTime'), '18:00', 'start time', true);
    if (full) {
      await answerField(meter, field('endDate'), EVENT_DATE, 'end date', false);
      await answerField(meter, field('endTime'), '22:00', 'end time', false);
      await press(meter, button(page, /Concert/), 'Concert card');
      meter.question('event type', false);
    }
    await press(meter, button(page, /Save & Continue/), 'Save & Continue');

    // Route step3, first stage: confirm the time window.
    await enter(page, meter, 'step3-time-window', '/listing/:id/step3', /\/listing\/\d+\/step3$/, button(page, /Find Available Providers/));
    await press(meter, button(page, /Find Available Providers/), 'Find Available Providers');

    // Route step3, second stage: choose a provider.
    // The calendar toolbar has its own "Next" button, so this one is scoped to the fixed bottom bar.
    const next = page.locator('.fixed.bottom-0').getByRole('button', { name: 'Next', exact: true });
    const venueCard = page
      .locator('div')
      .filter({ hasText: VENUE })
      .filter({ has: page.getByRole('button', { name: 'Request to Book' }) })
      .last();
    const providersReady = full ? venueCard : page.getByText('Selected Window');
    await enter(page, meter, 'step3-providers', '/listing/:id/step3', /\/listing\/\d+\/step3$/, providersReady);
    if (full) {
      const created = page.waitForResponse(
        (r) => r.url().includes('/api/scheduling/requests/create/') && r.request().method() === 'POST',
      );
      await press(meter, venueCard.getByRole('button', { name: 'Request to Book' }), `Request to Book: ${VENUE}`);
      meter.question('which venue to request', false);
      expect((await created).status(), 'the venue request must be created').toBe(201);
    }
    await press(meter, next, 'Next');

    // Route step4: location.
    await enter(page, meter, 'step4-location', '/listing/:id/step4', /\/listing\/\d+\/step4$/, page.getByRole('heading', { name: "Where's your event located?" }));
    const address = page.getByPlaceholder('Start typing an address...');
    await answerField(meter, address, 'Sandton', 'event address', true);
    await press(meter, page.locator('li', { hasText: 'Sandton, City of Johannesburg' }), 'address suggestion');
    await expect(next).toBeEnabled();
    await press(meter, next, 'Next');

    // Route step5: ticket pricing, defaults accepted.
    await enter(page, meter, 'step5-ticket-price', '/listing/:id/step5', /\/listing\/\d+\/step5$/, page.getByText('Base Price per Ticket'));
    await press(meter, next, 'Next');

    // Route step6: a page with no form.
    await enter(page, meter, 'step6-stand-out', '/listing/:id/step6', /\/listing\/\d+\/step6$/, page.getByText(/stand out/i).first());
    await press(meter, next, 'Next');

    // Route step7: amenities and perks.
    await enter(page, meter, 'step7-amenities', '/listing/:id/step7', /\/listing\/\d+\/step7$/, page.getByText('What does your event offer?'));
    if (full) {
      await press(meter, button(page, /Bar Available/), 'Bar Available');
      meter.question('amenity: bar', false);
      await press(meter, button(page, /Accepts Cards/), 'Accepts Cards');
      meter.question('amenity: card payments', false);
    }
    await press(meter, button(page, /^Next Step/), 'Next Step');

    // Route step8: media.
    await enter(page, meter, 'step8-media', '/listing/:id/step8', /\/listing\/\d+\/step8$/, page.getByRole('heading', { name: /Add photos/ }));
    if (full) {
      const chooser = page.waitForEvent('filechooser');
      const uploaded = page.waitForResponse(
        (r) => /\/api\/events\/event-drafts\/\d+\/assets\//.test(r.url()) && r.request().method() === 'POST',
      );
      await press(meter, button(page, 'Browse files'), 'Browse files');
      await (await chooser).setFiles({ name: 'poster.png', mimeType: 'image/png', buffer: TRANSPARENT_PNG });
      meter.count('pick the file in the system dialog', 'file-dialog');
      meter.question('event image', false);
      expect((await uploaded).status(), 'the image upload must be accepted').toBe(201);
      await expect(page.getByText('Uploads (1)')).toBeVisible({ timeout: 15_000 });
    }
    await expect(next).toBeEnabled();
    await press(meter, next, 'Next');

    // Route review: publish.
    await enter(page, meter, 'review-and-publish', '/listing/:id/review', /\/listing\/\d+\/review$/, button(page, 'Publish listing'));
    await press(meter, button(page, 'Publish listing'), 'Publish listing');
    await expect(button(page, 'Publish now')).toBeVisible({ timeout: 15_000 });
    const publishing = page.waitForResponse(
      (r) => /\/api\/events\/event-drafts\/\d+\/publish\//.test(r.url()) && r.request().method() === 'POST',
    );
    await press(meter, button(page, 'Publish now'), 'Publish now');
    const published = await publishing;
    const seconds = meter.finish();
    const body = await published.json();
    expect(published.status(), 'publish must succeed').toBe(200);
    expect(body.status).toBe('published');

    const screens = meter.screens.map((s) => ({ ...s, seconds: Number(s.seconds.toFixed(3)) }));
    const sum = (key: 'clicks' | 'clicks_on_controls' | 'clicks_into_fields' | 'clicks_in_file_dialog') =>
      screens.reduce((total, s) => total + s[key], 0);
    writeFileSync(
      OUT!,
      JSON.stringify(
        {
          mode: MODE,
          draft_id: draftId,
          published_event_id: body.published_event_id ?? body.data?.published_event_id ?? null,
          publish_status: published.status(),
          draft_status: body.status,
          totals: {
            screens: meter.routes.size,
            clicks: sum('clicks'),
            clicks_on_controls: sum('clicks_on_controls'),
            clicks_into_fields: sum('clicks_into_fields'),
            clicks_in_file_dialog: sum('clicks_in_file_dialog'),
            questions: screens.reduce((total, s) => total + s.questions.length, 0),
            questions_enforced: screens.reduce((total, s) => total + s.questions_enforced.length, 0),
            seconds: Number(seconds.toFixed(3)),
          },
          routes: [...meter.routes],
          screens,
          click_log: meter.clickLog,
          failed_requests: failed,
          page_errors: pageErrors,
          outside_hosts_stubbed: [...stubbedHosts].sort(),
        },
        null,
        2,
      ),
    );
  });
});
