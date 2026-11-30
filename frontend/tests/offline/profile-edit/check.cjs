/* Run with existing dependencies only:
   NODE_PATH=/path/to/existing/node_modules node frontend/tests/offline/profile-edit/check.cjs
   Artifacts go to /tmp/attica-profile-edit-offline. No server or real requests. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { build } = require('esbuild');
const { chromium } = require('playwright');
const postcss = require('postcss');
const tailwind = require('tailwindcss');
const root = path.resolve(__dirname, '../../..');
const out = '/tmp/attica-profile-edit-offline';
(async () => {
    fs.mkdirSync(out, { recursive: true });
    await build({ entryPoints: [path.join(__dirname, 'entry.jsx')], bundle: true, outfile: `${out}/app.js`, format: 'iife', nodePaths: process.env.NODE_PATH.split(path.delimiter), plugins: [{ name: 'offline-auth', setup(build) { build.onResolve({ filter: /^\.\/AuthContext$/ }, () => ({ path: path.join(__dirname, 'auth.jsx') })); } }], loader: { '.jsx': 'jsx' } });
    const utility = await postcss([tailwind({ content: [path.join(root, 'src/ProfilePage.jsx')], corePlugins: { preflight: true } })]).process('@tailwind base; @tailwind components; @tailwind utilities;', { from: undefined });
    const css = utility.css + fs.readFileSync(`${out}/app.css`, 'utf8');
    const js = fs.readFileSync(`${out}/app.js`, 'utf8');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const blocked = [];
    await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === 'https://fixture.invalid' && url.pathname === '/profile/edit') return route.fulfill({ contentType: 'text/html', body: `<meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'"><div id="root"></div><style>${css}</style><script>${js}</script>` });
        blocked.push(url.href);
        return route.abort();
    });
    const page = await context.newPage();
    for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.goto('https://fixture.invalid/profile/edit');
        await page.getByLabel('First Name', { exact: true }).waitFor();
        assert.equal(await page.locator('section').count(), 4);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at ${width}`);
        await page.screenshot({ path: `${out}/${width}.png`, fullPage: true });
    }
    await page.getByRole('button', { name: 'Save Gig & Booking Profile', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'saved successfully' }).waitFor();
    assert.equal((await page.evaluate(() => fixtureWrites))[0].path, '/api/artists/artists/992/');
    await page.getByRole('button', { name: 'Save Venue Defaults', exact: true }).click();
    assert.equal((await page.evaluate(() => fixtureWrites))[1].path, '/api/locations/locations/993/');
    await page.getByRole('button', { name: 'Monday', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Monday', exact: true }).getAttribute('aria-pressed'), 'false');
    for (const [roles, count] of [['ATTENDEE', 2], ['ARTIST', 3], ['VENUE_MANAGER', 3], ['ARTIST,VENUE_MANAGER', 4]]) {
        await page.goto(`https://fixture.invalid/profile/edit?roles=${roles}`);
        await page.getByLabel('First Name', { exact: true }).waitFor();
        assert.equal(await page.locator('section').count(), count);
    }
    await page.goto('https://fixture.invalid/profile/edit?roles=ATTENDEE');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Profile updated successfully.' }).waitFor();
    const accountWrites = await page.evaluate(() => fixtureWrites);
    assert.equal(accountWrites.length, 1);
    assert.equal(accountWrites[0].path, '/api/accounts/profile/');
    assert.equal(accountWrites[0].method, 'PUT');
    assert.deepEqual(Object.keys(accountWrites[0].body).sort(), ['bio', 'user']);
    await page.getByLabel('Change picture', { exact: true }).focus();
    assert.equal(await page.locator(':focus').getAttribute('id'), 'profile_picture');
    for (const state of ['loading', 'error', 'empty', 'save-error']) {
        await page.goto(`https://fixture.invalid/profile/edit?state=${state}`);
        if (state === 'loading') await page.getByRole('status').filter({ hasText: 'Loading profile' }).waitFor();
        if (state === 'error') await page.getByRole('alert').waitFor();
        if (state === 'empty') { await page.getByLabel('Artist / Stage Name').waitFor(); assert.equal(await page.getByLabel('Artist / Stage Name').inputValue(), ''); }
        if (state === 'save-error') { await page.getByRole('button', { name: 'Save Venue Defaults', exact: true }).click(); await page.getByRole('alert').filter({ hasText: 'Synthetic save failure' }).waitFor(); }
    }
    assert.deepEqual(blocked, []);
    await browser.close();
    console.log('PASS: four widths, role visibility, artist/venue saves, day selection, loading/error/empty/save-error; no real requests. Screenshots: ' + out);
})().catch(error => { console.error(error); process.exit(1); });
