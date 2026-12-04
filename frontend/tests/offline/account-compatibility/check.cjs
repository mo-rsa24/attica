// Existing dependencies only. No server, installs, or production services.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { build } = require('esbuild');
const { chromium } = require('playwright');
const src = path.resolve(__dirname, '../../../src');
const real = new Set(['ArtistDashboard.jsx', 'ServiceProviderDashboard.jsx', 'VenueManagerDashboard.jsx', 'ProfileRedirect.jsx', 'Logout.jsx', 'Profile.jsx', 'VendorProfileEdit.jsx', 'PostCreate.jsx']);
(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'attica-account-offline-'));
  let browser;
  try {
    await build({ entryPoints: [path.join(__dirname, 'entry.jsx')], bundle: true,
      outfile: path.join(out, 'app.js'), format: 'iife', jsx: 'automatic',
      nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
      plugins: [{ name: 'fixture-boundaries', setup(b) {
        b.onResolve({ filter: /AuthContext$/ }, () => ({ path: path.join(__dirname, 'auth.jsx') }));
        b.onResolve({ filter: /utils\/useAxios$/ }, () => ({ path: path.join(__dirname, 'api.js') }));
        b.onResolve({ filter: /^\.\// }, args => {
          if (args.importer !== path.join(src, 'App.jsx')) return;
          if (real.has(args.path.slice(2)) || args.path.startsWith('./utils/')) return;
          return { path: args.path, namespace: 'mock-leaf' };
        });
        b.onLoad({ filter: /.*/, namespace: 'mock-leaf' }, args => ({
          loader: 'jsx', resolveDir: __dirname,
          contents: args.path === './context/reactContext.jsx'
            ? 'export const EventCreationProvider = ({children}) => children;'
            : `export default function Leaf(){return <div data-leaf=${JSON.stringify(path.basename(args.path, '.jsx'))} />}`,
        }));
      } }],
    });
    const js = fs.readFileSync(path.join(out, 'app.js'), 'utf8');
    const css = fs.readFileSync(path.join(out, 'app.css'), 'utf8');
    browser = await chromium.launch({ headless: true, args: ['--disable-background-networking'] });
    const context = await browser.newContext({ serviceWorkers: 'block', offline: true });
    const blocked = [];
    await context.route('**/*', route => { blocked.push(route.request().url()); return route.abort(); });
    const user = { id: 9901, username: 'Synthetic member', email: 'fixture@example.invalid', roles: ['ARTIST'], profile_picture: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' };
    async function check(name, scenario, destination, verify, action) {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        await page.setContent(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; worker-src 'none'"><style>${css}</style><div id="root"></div>`);
        await page.evaluate(s => { window.scenario = s; }, { user, ...scenario });
        await page.addScriptTag({ content: js });
        await page.waitForFunction(expected => {
          const probe = document.querySelector('[data-testid="route"]');
          return probe && JSON.parse(probe.textContent).pathname === expected;
        }, destination);
        if (action) assert.equal(await page.locator('[data-testid="route"]').evaluate(el => JSON.parse(el.textContent).action), action);
        await verify(page);
        assert.deepEqual(await page.evaluate(() => observed.unexpected), []);
        assert.deepEqual(errors, []);
        console.log(`PASS: ${name}`);
      } finally { await page.close(); }
    }
    const leaf = name => async page => { await page.locator(`[data-leaf="${name}"]`).waitFor({ state: "attached" }); };
    for (const alias of ['artist', 'service', 'venue']) {
      await check(`dashboard/${alias} replaces with provider dashboard`, { path: `/dashboard/${alias}` }, '/provider-dashboard', leaf('ProviderDashboard'), 'REPLACE');
    }
    await check('profile direct artist ID skips lookup', { path: '/profile', user: { ...user, artist_profile_id: 9903 } }, '/artists/9903', async page => {
      await leaf('ArtistProfilePage')(page);
      assert.deepEqual(await page.evaluate(() => observed.api), []);
    }, 'REPLACE');
    for (const [name, options, destination] of [
      ['empty lookup editor fallback', {}, '/profile/edit'],
      ['failed lookup editor fallback', { lookupError: true }, '/profile/edit'],
      ['array lookup', { artists: [{ id: 9904 }] }, '/artists/9904'],
      ['paginated lookup', { artists: { results: [{ id: 9905 }] } }, '/artists/9905'],
    ]) {
      await check(`profile ${name}`, { path: '/profile', ...options }, destination, async page => {
        await leaf(destination === '/profile/edit' ? 'ProfilePage' : 'ArtistProfilePage')(page);
        assert.deepEqual(await page.evaluate(() => observed.api), [{ url: '/api/artists/artists/', config: { params: { user: 9901 } } }]);
      }, 'REPLACE');
    }
    await check('profile without user ID uses editor', { path: '/profile', user: { roles: [] } }, '/profile/edit', async page => {
      await leaf('ProfilePage')(page);
      assert.deepEqual(await page.evaluate(() => observed.api), []);
    }, 'REPLACE');
    await check('notes-only /me remains its own real profile leaf', { path: '/me' }, '/me', async page => {
      await page.getByText('fixture@example.invalid', { exact: true }).waitFor();
      assert.deepEqual(await page.evaluate(() => observed.fetch), []);
    }, 'POP');
    await check('notes-only /profile/update remains real vendor editor', { path: '/profile/update' }, '/profile/update', async page => {
      await page.waitForFunction(() => document.querySelector('input[name="name"]')?.value === 'Synthetic vendor');
      assert.deepEqual(await page.evaluate(() => observed.fetch), [{ url: '/api/vendors/profile/', method: 'GET' }]);
    }, 'POP');
    await check('logout calls mock once and reaches login', { path: '/logout' }, '/login', async page => {
      await leaf('Login')(page);
      assert.equal(await page.evaluate(() => observed.logout), 1);
    });
    await check('public wildcard replaces with login', { path: '/synthetic-missing', auth: false }, '/login', leaf('Login'), 'REPLACE');
    await check('authenticated wildcard replaces with home', { path: '/synthetic-missing' }, '/', leaf('HomePage'), 'REPLACE');
    await check('post/create mounts real form through App', { path: '/post/create' }, '/post/create', async page => {
      await page.getByRole('heading', { name: 'Create a post', exact: true }).waitFor();
      await page.getByLabel('Post text', { exact: true }).fill('Synthetic unsent draft');
      assert.deepEqual(await page.evaluate(() => observed.fetch), []);
    }, 'POP');
    assert.deepEqual(blocked, [], 'Unexpected browser network attempts (all aborted)');
    console.log('PASS: entirely offline; no browser network attempts.');
  } finally {
    if (browser) await browser.close();
    fs.rmSync(out, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
