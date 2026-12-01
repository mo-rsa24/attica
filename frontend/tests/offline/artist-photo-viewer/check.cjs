// NODE_PATH=/path/to/existing/node_modules node frontend/tests/offline/artist-photo-viewer/check.cjs
// Bundles the actual profile; synthetic fetch and data images only, no server or network.
const assert = require('node:assert/strict');
const path = require('node:path');
const { build } = require('esbuild');
const { chromium, expect } = require('@playwright/test');
const root = path.resolve(__dirname, '../../..');
(async () => {
    const result = await build({ stdin: { contents: `
        import React from 'react'; import {createRoot} from 'react-dom/client';
        import {MemoryRouter, Routes, Route} from 'react-router-dom';
        import ArtistProfilePage from './ArtistProfilePage.jsx';
        createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={['/artists/991']}><Routes><Route path="/artists/:id" element={<ArtistProfilePage/>}/></Routes></MemoryRouter>);
    `, resolveDir: path.join(root, 'src'), loader: 'jsx' }, bundle: true, write: false,
        nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
        format: 'iife', define: { 'process.env.NODE_ENV': '"test"' },
        plugins: [{ name: 'synthetic-auth', setup(build) {
            build.onResolve({ filter: /AuthContext$/ }, () => ({ path: 'auth', namespace: 'fixture' }));
            build.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export function useAuth(){return window.fixtureAuth}', loader: 'js' }));
        } }],
    });
    const css = (await require('postcss')([require('tailwindcss')({ content: [path.join(root, 'src/ArtistProfilePage.jsx')], corePlugins: { preflight: true } })]).process('@tailwind base; @tailwind utilities;', { from: undefined })).css;
    const browser = await chromium.launch({ headless: true });
    try {
        for (const scenario of [{ width: 1440, count: 3 }, { width: 390, count: 3 }, { width: 390, count: 1, owner: true }, { width: 390, count: 0 }]) {
            const page = await browser.newPage({ viewport: { width: scenario.width, height: 850 }, serviceWorkers: 'block' });
            const requests = [], errors = [];
            await page.route('**/*', route => { requests.push(route.request().url()); return route.abort(); });
            page.on('pageerror', error => errors.push(error.message));
            await page.setContent('<div id="root"></div>');
            await page.addStyleTag({ content: css });
            await page.evaluate(({ count, owner }) => {
                window.fixtureAuth = { user: { id: owner ? 42 : 43 }, tokens: null };
                window.calls = [];
                const image = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="teal"/></svg>');
                const items = [{ id: 1, image, caption: 'Synthetic stage' }, { id: 2, image: null, caption: 'Missing photo' }, { id: 3, image: 'data:image/png;base64,broken', caption: 'Broken photo' }].slice(0, count);
                window.fetch = async (url, options = {}) => {
                    window.calls.push({ url, method: options.method || 'GET' });
                    if (options.method) throw Error('Unexpected write');
                    let data;
                    if (url === '/api/artists/artists/991/') data = { id: 991, owner: 42, name: 'Synthetic Artist', contact_email: 'synthetic@example.test', phone_number: '0000000000' };
                    else if (url === '/api/artists/artists/991/portfolio/') data = items;
                    else if (url.startsWith('/api/accounts/social-posts/')) data = { results: [], has_more: false };
                    else if (['/api/artists/artists/991/events/', '/api/artists/artists/991/posts/', '/api/scheduling/reviews/?resource_owner_id=42', '/api/scheduling/resources/?owner_id=42'].includes(url)) data = [];
                    else throw Error(`Unexpected fixture URL: ${url}`);
                    return { ok: true, json: async () => data };
                };
            }, scenario);
            await page.addScriptTag({ content: result.outputFiles[0].text });
            await expect(page.getByRole('heading', { name: 'Synthetic Artist' })).toBeVisible();
            await expect(page.getByTestId('artist-avatar-initials')).toHaveText('SA');
            await expect(page.getByText('synthetic@example.test', { exact: true })).toBeVisible();
            await expect(page.getByText('0000000000', { exact: true })).toBeVisible();
            if (scenario.owner) await expect(page.getByText('+ Add photo', { exact: true })).toBeVisible();
            else await expect(page.getByRole('link', { name: 'Request Booking' })).toHaveAttribute('href', '/artists/991/book');
            const callsBefore = await page.evaluate(() => window.calls.length);
            if (scenario.count) {
                const tile = page.getByRole('button', { name: 'Open photo 1: Synthetic stage', exact: true });
                await tile.focus(); await page.keyboard.press('Enter');
                const dialog = page.getByRole('dialog', { name: 'Portfolio photos' });
                await expect(dialog).toBeVisible();
                await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
                await expect(dialog.getByText(`1 of ${scenario.count}`, { exact: true })).toBeVisible();
                await expect(dialog.getByText('Synthetic stage', { exact: true })).toBeVisible();
                await expect(dialog.locator('img').first()).toHaveJSProperty('naturalWidth', 600);
                await page.keyboard.press('Shift+Tab');
                assert(await dialog.evaluate(node => node.contains(document.activeElement)), 'focus trapped backwards');
                await page.keyboard.press('Tab');
                assert(await dialog.evaluate(node => node.contains(document.activeElement)), 'focus trapped forwards');
                if (scenario.count > 1) {
                    await page.keyboard.press('ArrowRight');
                    await expect(dialog.getByText('2 of 3', { exact: true })).toBeVisible();
                    await expect(dialog.getByText('Missing photo', { exact: true })).toBeVisible();
                    await expect(dialog.locator('div.flex-1').getByText('Image unavailable')).toBeVisible();
                    await dialog.getByRole('button', { name: 'Next photo', exact: true }).click();
                    await expect(dialog.getByText('3 of 3', { exact: true })).toBeVisible();
                    await expect(dialog.locator('div.flex-1').getByText('Image unavailable')).toBeVisible();
                    await page.keyboard.press('ArrowRight');
                    await expect(dialog.getByText('1 of 3', { exact: true })).toBeVisible();
                    await page.keyboard.press('ArrowLeft');
                    await expect(dialog.getByText('3 of 3', { exact: true })).toBeVisible();
                    await dialog.getByRole('button', { name: 'Previous photo', exact: true }).click();
                    await expect(dialog.getByText('2 of 3', { exact: true })).toBeVisible();
                    await dialog.getByRole('button', { name: 'Show photo 1', exact: true }).click();
                    await expect(dialog.getByText('1 of 3', { exact: true })).toBeVisible();
                } else {
                    await expect(dialog.getByRole('button', { name: 'Next photo' })).toBeDisabled();
                    await expect(dialog.getByRole('button', { name: 'Previous photo' })).toBeDisabled();
                    await page.keyboard.press('ArrowRight');
                    await expect(dialog.getByText('1 of 1', { exact: true })).toBeVisible();
                }
                assert(await dialog.evaluate(node => node.getBoundingClientRect().width <= innerWidth), 'viewer fits viewport');
                await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(tile).toBeFocused();
                await page.keyboard.press('Space'); await expect(dialog).toBeVisible();
                await dialog.getByRole('button', { name: 'Close', exact: true }).click(); await expect(tile).toBeFocused();
                if (scenario.count > 1) {
                    const third = page.getByRole('button', { name: 'Open photo 3: Broken photo', exact: true });
                    await third.click(); await expect(dialog.getByText('3 of 3', { exact: true })).toBeVisible();
                    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Escape'); await expect(third).toBeFocused();
                }
            } else {
                await expect(page.getByText('No portfolio photos yet.')).toBeVisible();
                await expect(page.getByRole('button', { name: /^Open photo/ })).toHaveCount(0);
            }
            await page.getByRole('button', { name: 'REVIEWS', exact: true }).click();
            await expect(page.getByText('No reviews yet')).toBeVisible();
            await page.getByRole('button', { name: 'PORTFOLIO', exact: true }).click();
            assert.equal(await page.evaluate(() => window.calls.length), callsBefore, 'viewer and tabs do not fetch');
            assert.deepEqual(requests, [], 'no network requests'); assert.deepEqual(errors, [], 'no runtime errors');
            await page.close();
        }
        console.log('PASS: desktop/mobile; keyboard/pointer opening, navigation/wrap, thumbnails, focus trap/restore, Escape/Close; missing/broken/empty/single; profile/contact/booking/upload visibility and tabs; zero network requests.');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
