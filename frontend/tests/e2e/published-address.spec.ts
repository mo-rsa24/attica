import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';
import { publishableSteps } from './publishable';

const BACKEND = 'http://127.0.0.1:8000';

test('a published event shows the address chosen at step 4', async ({ page, request }) => {
  const login = await request.post(`${BACKEND}/api/accounts/login/`, {
    data: { username: E2E_ORGANIZER.username, password: E2E_ORGANIZER.password },
  });
  expect(login.ok()).toBeTruthy();
  const tokens = await login.json();
  const headers = { Authorization: `Bearer ${tokens.access}` };
  await page.addInitScript((stored) => {
    localStorage.setItem('tokens', JSON.stringify({ access: stored.access, refresh: stored.refresh }));
  }, tokens);

  const address = `${Date.now()} Mandela Square, Sandton, Johannesburg`;
  const start = new Date(Date.now() + 44 * 24 * 60 * 60 * 1000).toISOString();
  const draft = await (await request.post(`${BACKEND}/api/events/event-drafts/`, { headers })).json();
  const patched = await request.patch(`${BACKEND}/api/events/event-drafts/${draft.id}/`, {
    headers,
    data: {
      current_step: 'review',
      data: {
        steps: publishableSteps(
          { name: `Address ${address}`, start_date: start },
          { location: { lat: -26.1076, lon: 28.0567, address } },
        ),
      },
    },
  });
  expect(patched.ok()).toBeTruthy();
  const published = await request.post(`${BACKEND}/api/events/event-drafts/${draft.id}/publish/`, { headers });
  expect(published.ok()).toBeTruthy();
  const { published_event_id: eventId } = await published.json();

  await page.goto(`/events/${eventId}`);

  const venueCard = page.getByRole('heading', { name: 'Venue', exact: true }).locator('..');
  await expect(venueCard).toContainText(address);
  await expect(page.getByText('Venue TBD')).toHaveCount(0);
  await venueCard.screenshot({ path: test.info().outputPath('published-address.png') });
});
