import { test, expect } from '@playwright/test';
import { buildSync } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Run with a standalone Playwright config: no webServer or globalSetup.
// This mounts only PostCreate, blocks network, and replaces fetch with a deferred mock.
const sourceDir = fileURLToPath(new URL('../../src', import.meta.url));
const output = buildSync({
  stdin: {
    contents: `import React from 'react';
      import { createRoot } from 'react-dom/client';
      import PostCreate from './PostCreate.jsx';
      import './styles/tokens.css';
      import AuthContext from './AuthContext.js';
      createRoot(document.getElementById('root')).render(
        <AuthContext.Provider value={{tokens: {access: 'synthetic-token'}}}>
          <PostCreate />
        </AuthContext.Provider>);`,
    resolveDir: sourceDir,
    loader: 'jsx',
  },
  nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
  bundle: true,
  outdir: '/tmp/post-create-fixture-bundle',
  write: false,
  format: 'iife',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"test"' },
}).outputFiles;
const bundle = output.find(file => file.path.endsWith('.js'))!.text;
const styles = output.find(file => file.path.endsWith('.css'))!.text;

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => route.abort());
  await page.setContent('<style>body { margin: 0; } * { box-sizing: border-box; }</style><div id="root"></div>');
  await page.addStyleTag({ content: styles });
  await page.evaluate(() => {
    const state = window as any;
    state.requests = [];
    window.fetch = (url, options) => {
      const body = options!.body as FormData;
      const image = body.get('image') as File | null;
      state.requests.push({
        url, method: options!.method, headers: options!.headers,
        keys: [...body.keys()], text: body.get('text'),
        image: image && { name: image.name, type: image.type, size: image.size },
      });
      return new Promise((resolve, reject) => {
        state.finish = (status: number) => resolve(new Response(null, { status }));
        state.fail = () => reject(new TypeError('Synthetic network failure'));
      });
    };
  });
  await page.addScriptTag({ content: bundle });
  await page.getByLabel('Post text').fill('Synthetic post text');
});

test('fast repeat submission sends one multipart request and announces success', async ({ page }) => {
  await page.locator('input[type=file]').setInputFiles({
    name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.from('synthetic image fixture'),
  });
  // Same-turn clicks exercise the ref guard before React commits disabled state.
  await page.getByRole('button', { name: 'Create', exact: true }).evaluate(button => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(page.getByRole('button', { name: 'Creating...' })).toBeDisabled();
  expect(await page.evaluate(() => (window as any).requests)).toEqual([{
    url: '/api/accounts/social-posts/', method: 'POST',
    headers: { Authorization: 'Bearer synthetic-token' },
    keys: ['image', 'text'], text: 'Synthetic post text',
    image: { name: 'synthetic.png', type: 'image/png', size: 23 },
  }]);
  await page.evaluate(() => (window as any).finish(201));
  await expect(page.getByRole('status')).toHaveText('Post created successfully.');
  await expect(page.getByRole('button', { name: 'Create', exact: true })).toBeEnabled();
  expect(page.url()).toBe('about:blank');
});

for (const outcome of [400, 401, 403, 500, 'network'] as const) {
  test(`preserves text and allows retry after ${outcome}`, async ({ page }) => {
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await page.evaluate(result => {
      if (result === 'network') (window as any).fail();
      else (window as any).finish(result);
    }, outcome);
    await expect(page.getByRole('alert')).toContainText('Your text has been kept.');
    await expect(page.getByRole('status')).toHaveCount(0);
    await expect(page.getByLabel('Post text')).toHaveValue('Synthetic post text');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).requests.map((r: any) => r.keys))).toEqual([['text'], ['text']]);
    await page.evaluate(() => (window as any).finish(201));
    await expect(page.getByRole('status')).toHaveText('Post created successfully.');
  });
}

for (const width of [375, 768, 1440]) {
  test(`composer fits ${width}px and exposes keyboard focus`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { name: 'Create a post' })).toBeVisible();
    await page.getByLabel('Post text').focus();
    await expect(page.getByLabel('Post text')).toBeFocused();
    expect(await page.getByLabel('Post text').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Add an image')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Create', exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('keeps the selected image and exact text through failure and retry', async ({ page }) => {
  await page.getByLabel('Post text').fill('  Synthetic multiline\npost  ');
  await page.getByLabel('Add an image').setInputFiles({
    name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.from('synthetic image fixture'),
  });
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.evaluate(() => (window as any).finish(500));
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const requests = await page.evaluate(() => (window as any).requests);
  expect(requests[1]).toEqual(requests[0]);
  expect(requests[1].text).toBe('  Synthetic multiline\npost  ');
});

test('preserves server-side validation for empty text', async ({ page }) => {
  await page.getByLabel('Post text').fill('');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  expect(await page.evaluate(() => (window as any).requests[0].text)).toBe('');
  await page.evaluate(() => (window as any).finish(400));
  await expect(page.getByRole('alert')).toContainText('Please try again.');
});
