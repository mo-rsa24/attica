// NODE_PATH=/path/to/existing/node_modules node frontend/tests/offline/venue-photo-viewer/check.cjs
// Actual page, synthetic API/data images, blocked network and stubbed websocket.
const assert = require('node:assert/strict');
const path = require('node:path');
const { build } = require('esbuild');
const { chromium, expect } = require('@playwright/test');
const root = path.resolve(__dirname, '../../..');
(async () => {
    const result = await build({ stdin: { contents: `
        import React from 'react'; import {createRoot} from 'react-dom/client';
        import {MemoryRouter, Routes, Route} from 'react-router-dom';
        import LocationDetailPage from './LocationDetailPage.jsx';
        createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={['/locations/991']}><Routes><Route path="/locations/:id" element={<LocationDetailPage/>}/></Routes></MemoryRouter>);
    `, resolveDir: path.join(root, 'src'), loader: 'jsx' }, bundle: true, write: false,
        nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
        loader: { '.css': 'empty' }, format: 'iife', define: { 'process.env.NODE_ENV': '"test"' },
        plugins: [{ name: 'offline-websocket', setup(b) {
            b.onResolve({ filter: /^websocket$/ }, () => ({ path: 'websocket', namespace: 'fixture' }));
            b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'export class w3cwebsocket { close() {} }' }));
        } }],
    });
    const css = (await require('postcss')([require('tailwindcss')({ content: [path.join(root, 'src/LocationDetailPage.jsx')] })]).process('@tailwind base; @tailwind utilities;', { from: undefined })).css;
    const browser = await chromium.launch({ headless: true });
    try {
        for (const scenario of [{ width: 1440, count: 3 }, { width: 390, count: 3 }, { width: 390, count: 1 }, { width: 390, count: 0 }]) {
            const page = await browser.newPage({ viewport: { width: scenario.width, height: 850 }, serviceWorkers: 'block' });
            const blocked = [], errors = [];
            await page.route('**/*', route => { blocked.push(route.request().url()); return route.abort(); });
            await page.routeWebSocket('**/*', ws => ws.close());
            page.on('pageerror', error => errors.push(error.message));
            await page.setContent('<div id="root"></div>');
            await page.addStyleTag({ content: css });
            await page.evaluate(({ count }) => {
                window.calls = [];
                const image = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="teal"/></svg>');
                const images = [{ id: 1, image_url: image, caption: 'Synthetic stage', image_type: 'gallery' }, { id: 2, image_url: null, alt: 'Missing photo', image_type: 'gallery' }, { id: 3, image_url: 'data:image/png;base64,broken', caption: 'Broken photo', image_type: 'gallery' }].slice(0, count);
                window.fetch = async (url, options = {}) => {
                    window.calls.push({ url, method: options.method || 'GET' });
                    if (options.method) throw Error('Unexpected write');
                    let data;
                    if (url === '/api/locations/locations/991/') data = { id: 991, name: 'Synthetic Venue', address: 'Synthetic address', price: 50, capacity: 100, image_url: count ? image : null, images, agent_avatar_url: image, agent_name: 'Synthetic Host', description: 'Existing description', virtual_tour_url: 'about:blank' };
                    else if (['/api/locations/locations/991/similar/', '/api/locations/locations/991/recommendations/'].includes(url)) data = [];
                    else throw Error(`Unexpected fixture URL: ${url}`);
                    return { ok: true, json: async () => data };
                };
            }, scenario);
            await page.addScriptTag({ content: result.outputFiles[0].text });
            await expect(page.getByRole('heading', { name: 'Synthetic Venue', exact: true })).toBeVisible();
            const tile = page.getByRole('button', { name: 'Open venue photos', exact: true });
            const dialog = page.getByRole('dialog', { name: 'Photos of Synthetic Venue' });
            await tile.focus(); await page.keyboard.press('Enter');
            await expect(dialog).toBeVisible();
            await expect(dialog).toHaveAttribute('aria-modal', 'true');
            await expect(dialog.getByRole('button', { name: 'Close photos' })).toBeFocused();
            await expect(dialog.getByText(`1 of ${scenario.count || 1}`, { exact: true })).toBeVisible();
            await page.keyboard.press('Shift+Tab');
            assert(await dialog.evaluate(node => node.contains(document.activeElement)), 'backward focus trap');
            await page.keyboard.press('Tab');
            assert(await dialog.evaluate(node => node.contains(document.activeElement)), 'forward focus trap');
            const stage = dialog.getByTestId('venue-photo-stage');
            if (scenario.count) await expect(stage.locator('img')).toHaveJSProperty('naturalWidth', 600);
            else await expect(stage.getByText('Image unavailable')).toBeVisible();
            if (scenario.count > 1) {
                await page.keyboard.press('ArrowRight');
                await expect(dialog.getByText('2 of 3', { exact: true })).toBeVisible();
                await expect(dialog.getByText('Missing photo', { exact: true })).toBeVisible();
                await expect(stage.getByText('Image unavailable')).toBeVisible();
                await dialog.getByRole('button', { name: 'Next photo' }).click();
                await expect(dialog.getByText('3 of 3', { exact: true })).toBeVisible();
                await expect(stage.getByText('Image unavailable')).toBeVisible();
                await page.keyboard.press('ArrowRight');
                await expect(dialog.getByText('1 of 3', { exact: true })).toBeVisible();
                await page.keyboard.press('ArrowLeft');
                await expect(dialog.getByText('3 of 3', { exact: true })).toBeVisible();
                await dialog.getByRole('button', { name: 'Previous photo' }).click();
                await expect(dialog.getByText('2 of 3', { exact: true })).toBeVisible();
                await dialog.getByRole('button', { name: 'Show photo 1', exact: true }).click();
                await expect(dialog.getByRole('button', { name: 'Show photo 1', exact: true })).toHaveAttribute('aria-current', 'true');
                await expect(dialog.getByText('Synthetic stage', { exact: true })).toBeVisible();
            } else {
                await expect(dialog.getByRole('button', { name: 'Next photo' })).toBeDisabled();
                await expect(dialog.getByRole('button', { name: 'Previous photo' })).toBeDisabled();
                await page.keyboard.press('ArrowRight');
                await expect(dialog.getByText('1 of 1', { exact: true })).toBeVisible();
            }
            assert(await dialog.evaluate(node => node.getBoundingClientRect().width <= innerWidth), 'viewer fits viewport');
            await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(tile).toBeFocused();
            await page.keyboard.press('Space'); await expect(dialog).toBeVisible();
            await dialog.getByRole('button', { name: 'Close photos' }).click(); await expect(tile).toBeFocused();
            if (scenario.count > 1) {
                await page.getByRole('button', { name: 'Select venue photo 3' }).focus();
                await page.keyboard.press('Enter'); await tile.click();
                await expect(dialog.getByText('3 of 3', { exact: true })).toBeVisible();
                await page.keyboard.press('Escape'); await expect(tile).toBeFocused();
            }
            await expect(page.getByText('Existing description', { exact: true })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Request to Book', exact: true })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Join Waitlist', exact: true })).toBeVisible();
            await page.getByRole('tab', { name: 'Virtual Tour' }).click();
            await expect(page.getByRole('tabpanel').locator('iframe')).toHaveAttribute('src', 'about:blank');
            await page.getByRole('tab', { name: 'Gallery', exact: true }).click();
            await expect(page.getByRole('tabpanel').locator('img')).toHaveCount(scenario.count);
            assert.equal(await page.evaluate(() => window.calls.length), 3, 'only the three existing read queries');
            assert(blocked.every(url => url.startsWith('https://maps.google.com/maps?')), 'only unchanged map requests attempted and blocked');
            assert.deepEqual(errors, [], 'no runtime errors');
            await page.close();
        }
        console.log('PASS: Chromium desktop/mobile; keyboard/pointer opening; arrows/buttons/wrap; captions/count/thumbnails; focus trap/restore; Escape/Close; missing/broken/empty/single; unchanged gallery/tour and booking controls; three synthetic reads. All network blocked (existing map only).');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
