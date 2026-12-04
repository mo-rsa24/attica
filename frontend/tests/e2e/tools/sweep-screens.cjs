/*
 * Opens every route in App.jsx at each width, measures it with measure-page.cjs,
 * records console errors and takes a picture.
 *
 *   node tests/e2e/tools/sweep-screens.cjs <ids.json> <out folder> [widths]
 *
 * Needs the app on :5173 and :8000, the seed_e2e logins and a user "sweep-admin"
 * with the same password. ids.json names one record of each kind a route needs.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const { measurePage } = require('./measure-page.cjs');

const [, , idsFile, outDir, widthList = '1440,1920,390'] = process.argv;
const I = JSON.parse(fs.readFileSync(idsFile));
const PASSWORD = fs.readFileSync(path.join(__dirname, '../global-setup.ts'), 'utf8').match(/password: '([^']+)'/)[1];
const BASE = 'http://localhost:5173';
const HEIGHTS = { 390: 844, 860: 900, 861: 900, 1024: 800, 1440: 900, 1920: 1080 };

const PLAN = {
  visitor: ['/', '/login', '/register'],
  'e2e-organizer': ['/', '/events', `/events/${I.event}`, '/events/new', ...(I.draft ? [`/events/new?draft=${I.draft}`] : []), '/my-events', '/my-events?tab=requests', '/dashboard/organizer',
    '/dm', `/dm/${I.room}`, '/search?q=E2E', `/organizers/${I.organizerId}`, '/services', `/services/${I.service}`,
    `/services/${I.service}/request`, '/artists', `/artists/${I.artist}`, `/artists/${I.bookArtist || I.artist}/book`, '/tours', `/tours/${I.tour}`,
    `/locations/${I.location}`, `/vendor/${I.vendorUser}`, '/profile', '/profile/edit', '/me', '/scheduling', '/createEvent',
    'LISTING:step1', 'LISTING:step3', 'LISTING:step3/location', 'LISTING:step3/artists', 'LISTING:step3/vendors', 'LISTING:step4',
    'LISTING:step5', 'LISTING:step6', 'LISTING:step7', 'LISTING:step8', 'LISTING:review', `/bookings/${I.request}`,
    `/booking-request/${I.request}`, `/booking-detail/${I.booking}`, `/booking-detail/${I.doneBooking}`, `/review/${I.doneBooking}`,
    '/legacy-bookings/999999', '/dashboard/artist', '/dashboard/service', '/dashboard/venue', '/onboarding'],
  'sweep-admin': ['/scheduling/ops'],
  'e2e-service': ['/provider-dashboard', '/provider-availability', '/create/service', '/profile/update', '/post/create', `/booking-request/${I.request}`, `/dm/${I.room}`],
  'e2e-venue': ['/provider-dashboard', '/provider-availability', '/create/venue', '/my-events'],
  'e2e-artist': ['/provider-dashboard', '/create/artist', '/profile/edit'],
  'e2e-buyer': ['/dashboard/tickets', `/events/${I.event}`],
};

const nameOf = (who, route) => `${who.replace('e2e-', '').replace('sweep-', '')}${route.replace('LISTING:', '/listing/')
  .replace(/\?tab=(\w+)/, '_$1').replace(/\?draft=\d+/, '_draft').replace(/\?.*/, '').replace(/\/\d+/g, '/id').replace(/\//g, '_')}`.replace(/_$/, '_home');

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const rows = [];
  let tokenRefusals = 0;
  for (const [who, routes] of Object.entries(PLAN)) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    // The dev server does not serve uploads, so seeded pictures can be answered from their folder.
    if (process.env.SWEEP_MEDIA) {
      await context.route('**/media/**', (route) => {
        const file = path.join(process.env.SWEEP_MEDIA, decodeURIComponent(new URL(route.request().url()).pathname.split('/media/')[1]));
        return fs.existsSync(file) ? route.fulfill({ path: file }) : route.continue();
      });
    }
    const page = await context.newPage();
    // SWEEP_ONLY=<pattern> measures just the routes that match it.
    const wanted = routes.filter((route) => !process.env.SWEEP_ONLY || new RegExp(process.env.SWEEP_ONLY).test(route));
    if (!wanted.length) { await context.close(); continue; }
    let errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text().slice(0, 200));
    });
    page.on('pageerror', (error) => errors.push(`CRASH ${error.message.slice(0, 200)}`));
    page.on('response', async (response) => {
      if (response.status() === 401 && /token_not_valid/.test(await response.text().catch(() => ''))) tokenRefusals += 1;
    });
    if (who !== 'visitor') {
      await page.goto(`${BASE}/login`);
      await page.getByPlaceholder('Enter your username').fill(who);
      await page.getByPlaceholder('Enter your password').fill(PASSWORD);
      await page.getByRole('button', { name: 'Log in' }).click();
      await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20000 });
    }
    let listing = '';
    for (let route of wanted) {
      const name = nameOf(who, route);
      if (route.startsWith('LISTING:')) {
        if (!listing) {
          await page.goto(`${BASE}/createEvent`);
          await page.getByRole('button', { name: 'Get started' }).click({ timeout: 8000 }).catch(() => {});
          await page.waitForURL(/\/listing\/\d+/, { timeout: 8000 }).catch(() => {});
          listing = (new URL(page.url()).pathname.match(/\/listing\/(\d+)/) || [])[1] || '0';
        }
        route = `/listing/${listing}/${route.slice(8)}`;
      }
      for (const width of widthList.split(',').map(Number)) {
        errors = [];
        const row = { who, route, name, width };
        await page.setViewportSize({ width, height: HEIGHTS[width] || 900 });
        try {
          await page.goto(BASE + route, { timeout: 25000 });
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(700);
          Object.assign(row, await page.evaluate(measurePage), {
            at: new URL(page.url()).pathname,
            height: await page.evaluate(() => document.documentElement.scrollHeight),
          });
          await page.screenshot({ path: `${outDir}/${name}.${width}.png`, fullPage: row.height < 2600 });
        } catch (error) {
          row.failed = error.message.split('\n')[0].slice(0, 200);
        }
        row.errors = [...new Set(errors)];
        rows.push(row);
      }
    }
    await context.close();
  }
  await browser.close();
  fs.writeFileSync(`${outDir}/results.json`, JSON.stringify(rows, null, 1));
  console.log(`measured ${rows.length} screen and width pairs; token_not_valid answers: ${tokenRefusals}`);
})();
