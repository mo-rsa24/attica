import { test, expect, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Serverless synthetic harness: run with a standalone Playwright config that has
// no globalSetup or webServer (the repository default starts real services).
// Bundles the actual page and wizard using Vite's installed esbuild dependency.
// All browser requests are fulfilled or aborted; no credentials are used.
const require = createRequire(import.meta.url);
let bundle: string;

test.beforeAll(async () => {
  const { build } = createRequire(require.resolve('vite'))('esbuild');
  const result = await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, Routes, Route } from 'react-router-dom';
        import AuthContext from './src/AuthContext.js';
        import CreateServicePage from './src/pages/CreateServicePage.jsx';
        createRoot(document.getElementById('root')).render(
          <AuthContext.Provider value={{ tokens: null, setTokens: () => {} }}>
            <MemoryRouter initialEntries={['/create/service']}>
              <Routes>
                <Route path="/create/service" element={<CreateServicePage />} />
                <Route path="/dashboard/service" element={<h1>Synthetic service dashboard</h1>} />
              </Routes>
            </MemoryRouter>
          </AuthContext.Provider>
        );`,
      loader: 'jsx',
      resolveDir: fileURLToPath(new URL('../../', import.meta.url)),
    },
    bundle: true,
    write: false,
    format: 'iife',
    define: { 'process.env.NODE_ENV': '"test"' },
  });
  bundle = result.outputFiles[0].text;
});

async function mount(page: Page) {
  // Later test-specific routes take precedence over this deny-by-default route.
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url === 'http://synthetic.invalid/') {
      return route.fulfill({ contentType: 'text/html', body: '<div id="root"></div>' });
    }
    if (url.endsWith('/api/vendors/vendors/1/amenities/')) {
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: [] });
    }
    return route.abort();
  });
}

async function open(page: Page) {
  await page.goto('http://synthetic.invalid/');
  await page.addScriptTag({ content: bundle });
}

const categories = [{ id: 7, name: 'Synthetic category' }];

test('category failure is distinct from empty, retry preserves entries and recovers', async ({ page }) => {
  await mount(page);
  let attempts = 0;
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/vendors/categories/', async route => {
    attempts += 1;
    if (attempts === 1) {
      await pending;
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, status: 503, json: { detail: 'Unavailable' } });
    }
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: attempts === 2 ? [] : categories });
  });
  await open(page);
  await expect(page.getByRole('status')).toContainText('Loading categories');
  await page.getByLabel('Service Name').fill('Retained service');
  release();
  await expect(page.getByRole('alert')).toContainText('Categories could not be loaded');
  await expect(page.getByText('No categories are available.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry categories' }).click();
  await expect(page.getByRole('status')).toContainText('No categories are available');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Retry categories' }).click();
  await page.getByRole('combobox', { name: 'Category' }).click();
  await page.getByRole('option', { name: 'Synthetic category' }).click();
  await expect(page.getByLabel('Service Name')).toHaveValue('Retained service');
  expect(attempts).toBe(3);
});

for (const failure of [
  { name: 'role denial', status: 403, body: { detail: 'Only service providers can create services.' }, message: 'Only service providers can create services.' },
  { name: 'missing vendor', status: 400, body: { vendor: 'No vendor profile is linked to this account.' }, message: 'No vendor profile is linked to this account.' },
  { name: 'field validation', status: 400, body: { name: ['This field is required.'] }, message: 'This field is required.' },
  { name: 'network failure', status: 0, body: {}, message: 'Failed to create service. Please check all required fields.' },
]) {
  test(`${failure.name}: persistent error, preserved input and successful retry`, async ({ page }) => {
    await mount(page);
    await page.route('**/api/vendors/categories/', route => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: categories }));
    const bodies: string[] = [];
    await page.route('**/api/vendors/services/', route => {
      expect(route.request().method()).toBe('POST');
      expect(route.request().headers()['content-type']).toContain('multipart/form-data');
      bodies.push(route.request().postDataBuffer()!.toString());
      if (bodies.length > 1) return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, status: 201, json: { id: 99 } });
      return failure.status ? route.fulfill({ headers: { 'access-control-allow-origin': '*' }, status: failure.status, json: failure.body }) : route.abort();
    });
    const dialogs: string[] = [];
    page.on('dialog', async dialog => { dialogs.push(dialog.message()); await dialog.dismiss(); });
    await open(page);
    await page.getByLabel('Service Name').fill('Synthetic service');
    await page.getByRole('combobox', { name: 'Category' }).click();
    await page.getByRole('option', { name: 'Synthetic category' }).click();
    await page.getByLabel('Description').fill('Synthetic description');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByLabel('Price (ZAR)').fill('250');
    await page.getByLabel('Number of Guests').fill('10');
    await page.getByLabel('Available Timeslots').fill('10:00-12:00');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.locator('input[type=file]').setInputFiles({
      name: 'synthetic.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1cAAAAASUVORK5CYII=', 'base64'),
    });
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(failure.message);
    await expect(page.getByRole('alert')).toContainText('Your entries are still here');
    await page.getByRole('button', { name: 'Back', exact: true }).last().click();
    await expect(page.getByAltText('Preview')).toBeVisible();
    await page.getByRole('button', { name: 'Back', exact: true }).last().click();
    await expect(page.getByLabel('Price (ZAR)')).toHaveValue('250');
    await page.getByRole('button', { name: 'Back', exact: true }).last().click();
    await expect(page.getByLabel('Service Name')).toHaveValue('Synthetic service');
    await expect(page.getByLabel('Description')).toHaveValue('Synthetic description');
    await expect(page.getByRole('alert')).toContainText(failure.message);
    for (let step = 0; step < 3; step++) await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Synthetic service dashboard' })).toBeVisible();
    for (const body of bodies) {
      for (const [field, value] of Object.entries({ name: 'Synthetic service', category: '7', description: 'Synthetic description', price: '250', number_of_guests: '10', max_capacity: '100', location_tags: 'JHB', available_timeslots: '10:00-12:00' })) {
        expect(body).toContain(`name="${field}"\r\n\r\n${value}\r\n`);
      }
      expect(body).toContain('name="image"; filename="synthetic.png"');
    }
    expect(bodies).toHaveLength(2);
    expect(dialogs).toEqual([]);
  });
}
