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
        import { MemoryRouter, Routes, Route } from 'react-router-dom';
        import RequestToBook from './RequestToBook.jsx';
        createRoot(document.getElementById('root')).render(
          <MemoryRouter initialEntries={['/services/24/request']}>
           <Routes><Route path="/services/:id/request" element={<RequestToBook />} /></Routes>
          </MemoryRouter>);`,
      resolveDir: fileURLToPath(new URL('../../src', import.meta.url)), loader: 'jsx',
    },
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: {'process.env.NODE_ENV': '"test"'},
  });
  bundle = result.outputFiles[0].text;
});

async function open(page: Page, status: number, width: number) {
  await page.setViewportSize({width, height: 900});
  await page.route('**/*', route => route.abort());
  await page.setContent('<div id="root"></div>');
  await page.evaluate(code => {
    let first = true;
    window.fetch = async input => {
      if (String(input) !== '/api/vendors/services/24/') throw new Error('Unexpected request');
      const responseStatus = first ? code : 200;
      first = false;
      return new Response(JSON.stringify(responseStatus === 200 ? {id:24,name:'A synthetic service',vendor:null,reviews:null,price:400} : {}), {status:responseStatus});
    };
  }, status);
  await page.addScriptTag({content: bundle});
}
for (const width of [1440, 390]) {
  test(`loading failure retries and tolerates missing vendor and ratings at ${width}`, async ({page}) => {
    await open(page, 503, width);
    await expect(page.getByRole('alert')).toContainText('couldn’t load');
    await page.getByRole('button', {name:'Try again'}).click();
    await expect(page.getByRole('heading', {name:'A synthetic service'})).toBeVisible();
    await expect(page.getByRole('heading', {name:'This page cannot send booking requests'})).toBeVisible();
    await expect(page.getByText('Nothing has been sent', {exact:false})).toContainText('the provider');
    await expect(page.getByText('Rating unavailable', {exact:false})).toBeVisible();
    await expect(page.getByRole('link', {name:'Book inside an event'})).toHaveAttribute('href', '/createEvent');
  });
}
test('a missing service is not a server failure', async ({page}) => {
  await open(page, 404, 1000);
  await expect(page.getByRole('status')).toContainText('Service not found');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
