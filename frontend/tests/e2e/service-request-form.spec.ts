import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const BACKEND = 'http://localhost:8000';

test('the service request form says why it cannot book and sends nothing', async ({ page, request }) => {
  const login = await request.post(`${BACKEND}/api/accounts/login/`, {
    data: { username: E2E_ORGANIZER.username, password: E2E_ORGANIZER.password },
  });
  expect(login.ok()).toBeTruthy();
  const tokens = await login.json();
  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, tokens);

  const services = await (await request.get(`${BACKEND}/api/vendors/services/`)).json();
  const service = (services.results ?? services)[0];

  const writes: string[] = [];
  page.on('request', (sent) => {
    if (sent.method() !== 'GET' && /booking-requests|request-book/.test(sent.url())) writes.push(sent.url());
  });

  await page.goto(`/services/${service.id}/request`);

  const notice = page.getByRole('status');
  await expect(notice).toContainText('This page cannot send booking requests');
  await expect(notice.getByRole('link', { name: 'Book inside an event' })).toHaveAttribute('href', '/createEvent');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0);
  await notice.screenshot({ path: test.info().outputPath('cannot-book-notice.png') });
  expect(writes).toEqual([]);
});
