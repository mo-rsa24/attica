// No server or installs: SYNTHETIC_DEPS=/path/to/existing/node_modules node this-file
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const deps = process.env.SYNTHETIC_DEPS;
assert(deps, 'Set SYNTHETIC_DEPS to existing frontend node_modules');
const require = createRequire(resolve(deps, '../package.json'));
const { build } = require('esbuild');
const { chromium } = require('playwright');
const root = resolve(import.meta.dirname, '../..');
const bundle = await build({
  stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import {MemoryRouter, Routes, Route} from 'react-router-dom'; import ListingPage from './src/ListingPage.jsx'; createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={['/services/123']}><Routes><Route path='/services/:id' element={<ListingPage/>}/></Routes></MemoryRouter>);`, resolveDir: root, loader: 'jsx' },
  bundle: true, write: false, nodePaths: [deps],
  plugins: [{ name: 'synthetic-auth', setup(b) {
    b.onResolve({ filter: /^\.\/AuthContext$/ }, () => ({ path: 'auth', namespace: 'fixture' }));
    b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: `export const useAuth = () => ({user: window.fixtureUser});` }));
  } }],
});
const css = await require('postcss')([require('tailwindcss')({content: [{raw: readFileSync(resolve(root, 'src/ListingPage.jsx'), 'utf8') + readFileSync(resolve(root, 'src/ReservationWidget.jsx'), 'utf8')} ]})]).process('@tailwind base; @tailwind components; @tailwind utilities;', {from: undefined});
const browser = await chromium.launch({headless: true});
try {
  const context = await browser.newContext({serviceWorkers: 'block'});
  const unexpected = [];
  let service;
  const calls = [];
  const base = {id: 123, name: 'Synthetic service', image: '/photos/1.svg', gallery: Array.from({length: 6}, (_, i) => ({image: `/photos/${i + 2}.svg`})), reviews: [], amenities: [], policies: [], price: 100, description: 'Synthetic description', location_tags: '', vendor: null};
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    calls.push(url.pathname);
    if (url.origin !== 'http://fixture.invalid') { unexpected.push(request.url()); return route.abort(); }
    if (url.pathname === '/services/123') return route.fulfill({contentType: 'text/html', body: '<div id="root"></div>'});
    if (url.pathname === '/api/vendors/services/123/') return route.fulfill({json: service});
    if (url.pathname === '/api/vendors/services/123/availability/') return route.fulfill({json: {unavailable_dates: [], timeslots: []}});
    if (/^\/photos\/[1-7]\.svg$/.test(url.pathname)) return route.fulfill({contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#365b73"/></svg>'});
    if (url.pathname === '/photos/broken.svg') return route.fulfill({status: 404, body: ''});
    unexpected.push(request.url());
    return route.abort();
  });
  await context.routeWebSocket('**/*', ws => {unexpected.push('websocket'); ws.close();});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  async function mount(data = base, user = null) {
    service = data;
    await page.goto('http://fixture.invalid/services/123');
    await page.evaluate(user => {window.fixtureUser = user;}, user);
    await page.addStyleTag({content: css.css});
    await page.addScriptTag({content: bundle.outputFiles[0].text});
    await page.getByRole('heading', {name: base.name, exact: true}).waitFor();
  }
  const dialog = page.getByRole('dialog', {name: 'Synthetic service photos'});
  const tile = index => page.getByRole('button', {name: `Open Synthetic service — photo ${index}`, exact: true});
  const thumb = index => dialog.getByRole('button', {name: `View Synthetic service — photo ${index}`, exact: true});
  async function count(value) {await page.waitForFunction(value => document.querySelector('dialog [aria-live]')?.textContent.startsWith(value), value);}
  await mount();
  assert.equal(await page.getByRole('button', {name: /^Open Synthetic/}).count(), 5);
  assert(!calls.includes('/photos/6.svg'), 'off-grid photos should wait until opening');
  await tile(3).focus(); await page.keyboard.press('Enter');
  await dialog.waitFor(); await count('3 of 7');
  assert(await dialog.getByRole('button', {name: 'Close photos'}).evaluate(el => el === document.activeElement));
  assert.equal(await dialog.getByRole('group', {name: 'Photo thumbnails'}).getByRole('button').count(), 7);
  await page.keyboard.press('ArrowRight'); await count('4 of 7');
  await page.keyboard.press('ArrowLeft'); await count('3 of 7');
  await dialog.getByRole('button', {name: 'Next photo'}).click(); await count('4 of 7');
  await dialog.getByRole('button', {name: 'Previous photo'}).click(); await count('3 of 7');
  await thumb(7).click(); await count('7 of 7');
  assert.equal(await thumb(7).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('ArrowRight'); await count('1 of 7');
  await page.keyboard.press('ArrowLeft'); await count('7 of 7');
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press(i < 7 ? 'Tab' : 'Shift+Tab');
    assert(await page.evaluate(() => !!document.activeElement.closest('dialog')), 'focus must stay in modal');
  }
  assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
  await page.keyboard.press('Escape'); await dialog.waitFor({state: 'hidden'});
  assert(await tile(3).evaluate(el => el === document.activeElement));
  assert.equal(await page.evaluate(() => document.body.style.overflow), '');
  await tile(2).focus(); await page.keyboard.press('Space'); await count('2 of 7');
  await dialog.getByRole('button', {name: 'Close photos'}).click();
  assert(await tile(2).evaluate(el => el === document.activeElement));
  const all = page.getByRole('button', {name: 'Show all photos (7)'});
  await all.click(); await count('1 of 7');
  for (const width of [320, 390, 1000, 1440]) {
    await page.setViewportSize({width, height: 800});
    assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), `dialog overflow at ${width}`);
    assert(await thumb(1).isVisible());
  }
  await page.keyboard.press('Escape'); assert(await all.evaluate(el => el === document.activeElement));
  for (const size of [1, 2, 3, 4, 5]) {
    await mount({...base, gallery: base.gallery.slice(0, size - 1)});
    await tile(1).click(); await count(`1 of ${size}`);
    assert.equal(await dialog.getByRole('button', {name: 'Next photo'}).isDisabled(), size === 1);
    assert.equal(await dialog.getByRole('button', {name: 'Previous photo'}).isDisabled(), size === 1);
    await page.keyboard.press('Escape');
  }
  await mount({...base, image: null, gallery: [{image: ''}, null, {image: '/photos/broken.svg'}, {image: '/photos/2.svg'}]});
  await tile(1).getByRole('img', {name: /Image unavailable/}).waitFor();
  await tile(1).click(); await count('1 of 2');
  await dialog.locator('div.h-\\[50dvh\\]').getByRole('img', {name: /Image unavailable/}).waitFor();
  await page.keyboard.press('ArrowRight'); await count('2 of 2');
  await page.waitForFunction(() => {const image = document.querySelector('dialog img'); return image?.complete && image.naturalWidth > 0;});
  await page.keyboard.press('Escape');
  await mount({...base, image: ' ', gallery: [{image: null}]});
  await page.getByText('No photos available', {exact: true}).waitFor();
  assert.equal(await page.getByRole('button', {name: /Show all photos/}).count(), 0);
  assert.equal(await page.locator('img').count(), 0);
  // Render the unchanged real booking controls for both existing auth states.
  for (const user of [null, {roles: ['EVENT_ORGANIZER']}]) {
    await mount(base, user);
    assert.equal(await page.getByRole('button', {name: 'Request to Book', exact: true}).count(), 1);
    assert(await page.getByRole('button', {name: 'Request to Book', exact: true}).isDisabled());
  }
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
  console.log('PASS: offline service listing; keyboard opening, navigation, thumbnails, count, focus containment/restoration, Escape, 1–7 photos, missing/broken media, modal widths, existing booking control visibility. All requests intercepted; no services started.');
  await context.close();
} finally {await browser.close();}
