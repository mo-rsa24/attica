import { test, expect, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let bundle: string;

test.beforeAll(async () => {
  const { build } = createRequire(require.resolve('vite'))('esbuild');
  const result = await build({
    stdin: {
      contents: `import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, useNavigate } from 'react-router-dom';
        import SearchPage from './SearchPage.jsx';
        function Harness() {
          const navigate = useNavigate();
          return <><button onClick={() => navigate(-1)}>Back fixture</button>
            <button onClick={() => navigate(1)}>Forward fixture</button><SearchPage /></>;
        }
        createRoot(document.getElementById('root')).render(
          <React.StrictMode><MemoryRouter initialEntries={['/search?q=alpha&type=events']}>
            <Harness />
          </MemoryRouter></React.StrictMode>);`,
      resolveDir: fileURLToPath(new URL('../../src', import.meta.url)), loader: 'jsx',
    },
    plugins: [{
      name: 'synthetic-search-api',
      setup(build: any) {
        build.onResolve({ filter: /\/utils\/useAxios$/ }, () => ({ path: 'api', namespace: 'fixture' }));
        build.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: `
          window.searchRequests = [];
          const api = { get: (url, options) => new Promise((resolve, reject) => {
            // Deliberately ignore abort: late completions must still be harmless.
            window.searchRequests.push({ url, ...options.params, resolve, reject });
          }) };
          export default () => api;` }));
      },
    }],
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  bundle = result.outputFiles[0].text;
});

async function open(page: Page) {
  await page.route('**/*', route => route.abort());
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ content: bundle });
  await expect(page.getByRole('searchbox')).toHaveValue('alpha');
}

async function finish(page: Page, q: string, type: string, name?: string, fail = false) {
  await expect.poll(() => page.evaluate(({ q, type }) =>
    (window as any).searchRequests.some((r: any) => r.q === q && r.type === type && !r.done), { q, type })).toBe(true);
  await page.evaluate(({ q, type, name, fail }) => {
    for (const r of (window as any).searchRequests.filter((r: any) => r.q === q && r.type === type && !r.done)) {
      r.done = true;
      if (fail) r.reject(new Error('Synthetic failure'));
      else r.resolve({ data: { artists: [], services: [], events: name ? [{ id: 'fixture', name }] : [] } });
    }
  }, { q, type, name, fail });
}

test('latest query and filter win even when obsolete requests finish later', async ({ page }) => {
  await open(page);
  await expect(page.getByText('No results for', { exact: false })).toHaveCount(0);
  await page.getByRole('searchbox').fill('beta');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await finish(page, 'beta', 'all', 'Current synthetic event');
  await finish(page, 'beta', 'events', 'Obsolete filter event');
  await finish(page, 'alpha', 'events', undefined, true);
  await expect(page.getByText('Current synthetic event')).toBeVisible();
  await expect(page.getByText('Obsolete filter event')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('navigation restores query and filter; blank search hides old results', async ({ page }) => {
  await open(page);
  await finish(page, 'alpha', 'events', 'Alpha fixture');
  await page.getByRole('searchbox').fill('beta');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: 'Services', exact: true }).click();
  await page.getByRole('button', { name: 'Back fixture' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('beta');
  await expect(page.getByRole('button', { name: 'Events', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Back fixture' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('alpha');
  await page.getByRole('button', { name: 'Forward fixture' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('beta');
  await page.getByRole('button', { name: 'Forward fixture' }).click();
  await expect(page.getByRole('button', { name: 'Services', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('searchbox').fill('   ');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await finish(page, 'beta', 'services', 'Late fixture');
  await expect(page.getByRole('heading', { name: 'Search Attica' })).toBeVisible();
  await expect(page.getByText('Late fixture')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('failure and retry retain query and filter, and only success can be empty', async ({ page }) => {
  await open(page);
  await finish(page, 'alpha', 'events', undefined, true);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('No results for', { exact: false })).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('alpha');
  await expect(page.getByRole('status', { name: 'Searching' })).toBeAttached();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('No results for', { exact: false })).toHaveCount(0);
  await finish(page, 'alpha', 'events');
  await expect(page.getByRole('heading', { name: 'No results for "alpha"' })).toBeVisible();
});
