import { test, expect, type Browser, type APIRequestContext } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const BACKEND = 'http://127.0.0.1:8000';

async function signIn(browser: Browser, request: APIRequestContext, username: string, role: string, width: number) {
  const login = await request.post(`${BACKEND}/api/accounts/login/`, {
    data: { username, password: E2E_ORGANIZER.password },
  });
  expect(login.ok()).toBeTruthy();
  const { access, refresh } = await login.json();
  const context = await browser.newContext({ viewport: { width, height: 820 } });
  await context.addInitScript(({ access, refresh, role }) => {
    localStorage.setItem('tokens', JSON.stringify({ access, refresh }));
    localStorage.setItem('currentRole', role);
  }, { access, refresh, role });
  return { context, page: await context.newPage(), headers: { Authorization: `Bearer ${access}` } };
}

for (const useFallback of [false, true]) {
test(`a provider finds and replies to a new organizer DM from phone navigation (fallback=${useFallback})`, async ({ browser, request }) => {
  const sender = await signIn(browser, request, E2E_ORGANIZER.username, 'EVENT_ORGANIZER', 1280);
  const recipient = await signIn(browser, request, 'e2e-artist', 'ARTIST', 390);
  try {
    const room = await request.post(`${BACKEND}/api/chat/rooms/with/e2e-artist/`, { headers: sender.headers });
    expect(room.ok()).toBeTruthy();
    const { id } = await room.json();
    const question = `Synthetic session check ${Date.now()}`;
    const reply = `Confirmed for ${question}`;
    if (useFallback) {
      // Disable only this test browser's realtime channel. The real scratch API stays up.
      await sender.page.routeWebSocket('**/ws/chat/rooms/**', socket => socket.close());
    }
    await sender.page.goto(`/dm/${id}`);
    await sender.page.getByPlaceholder('Type a message...').fill(question);
    await sender.page.getByPlaceholder('Type a message...').press('Enter');
    await expect(sender.page.getByText(question, { exact: true })).toBeVisible();

    await recipient.page.goto('/');
    await recipient.page.getByRole('button', { name: 'My work', exact: true }).click();
    await recipient.page.getByRole('dialog').getByRole('link', { name: 'Messages', exact: true }).click();
    await expect(recipient.page).toHaveURL(/\/dm$/);
    await recipient.page.getByRole('link', { name: new RegExp(E2E_ORGANIZER.username) }).click();
    await expect(recipient.page.getByText(question, { exact: true })).toBeVisible();
    await recipient.page.getByPlaceholder('Type a message...').fill(reply);
    await recipient.page.getByPlaceholder('Type a message...').press('Enter');
    await expect(recipient.page.getByText(reply, { exact: true })).toBeVisible();
    await recipient.page.reload();
    await expect(recipient.page.getByText(reply, { exact: true })).toBeVisible();
    if (useFallback) {
      await expect(sender.page.getByText('Realtime updates are temporarily unavailable.', { exact: false })).toBeVisible();
      await expect(sender.page.getByText(reply, { exact: true })).toBeVisible({ timeout: 15_000 });
    }
    await sender.page.reload();
    await expect(sender.page.getByText(reply, { exact: true })).toBeVisible();
  } finally {
    await Promise.all([sender.context.close(), recipient.context.close()]);
  }
});
}
