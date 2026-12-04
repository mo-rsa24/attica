/** Search must answer, and the book artist page must open for an artist with genres. */
import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

async function logIn(page: Page) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(E2E_ORGANIZER.username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.use({ viewport: { width: 1440, height: 900 } });

test('search answers with results', async ({ page }) => {
  await logIn(page);
  const answer = page.waitForResponse((r) => r.url().includes('/api/search/'));
  await page.goto('/search?q=E2E');
  expect((await answer).status()).toBe(200);
  await expect(page.getByText(/E2E/).first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('search.png') });
});

test('the book artist page opens for an artist with genres', async ({ page }) => {
  await logIn(page);
  // The real artist record, with genres filled in on the way to the page.
  let artistId = '';
  await page.route(/\/api\/artists\/artists\/\d+\/$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), genres: 'Jazz, Soul' } });
  });
  const list = await page.request.get('/api/artists/artists/');
  const body = await list.json();
  artistId = String((body.results ?? body).find((a: { name: string }) => a.name.startsWith('E2E')).id);
  await page.goto(`/artists/${artistId}/book`);
  await expect(page.getByText('Jazz', { exact: true })).toBeVisible();
  await expect(page.getByText('Soul', { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('book-artist.png') });
});

test('an event result names its venue, never the venue number', async ({ page }) => {
  await logIn(page);
  await page.route('**/api/search/**', (route) => route.fulfill({ json: { query: 'Kudu', artists: [], services: [],
    events: [{ id: 9, name: 'Kudu Night', date: '2027-01-02', location: 6, venue: 'Marula Hall' }] } }));
  await page.goto('/search?q=Kudu');
  await expect(page.getByText('2027-01-02 · Marula Hall')).toBeVisible();
});
