import { test, expect } from '@playwright/test';
import { E2E_ORGANIZER } from '/home/molef/Work/attica/frontend/tests/e2e/global-setup';
const BACKEND = 'http://127.0.0.1:8000';
const SHOTS = __dirname + '/../../screens';
async function login(request, username) {
  const res = await request.post(`${BACKEND}/api/accounts/login/`, { data: { username, password: E2E_ORGANIZER.password } });
  expect(res.ok()).toBeTruthy();
  return res.json();
}
test('capture one chat message arriving live', async ({ browser, request }) => {
  const org = await login(request, E2E_ORGANIZER.username);
  const art = await login(request, 'e2e-artist');
  const roomRes = await request.post(`${BACKEND}/api/chat/rooms/with/e2e-artist/`, { headers: { Authorization: `Bearer ${org.access}` } });
  expect(roomRes.ok(), await roomRes.text()).toBeTruthy();
  const room = await roomRes.json();
  const id = room.id ?? room.room?.id ?? room.room_id;
  console.log('room keys', Object.keys(room), 'id', id);
  const open = async (tokens) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.addInitScript((t) => localStorage.setItem('tokens', JSON.stringify({ access: t.access, refresh: t.refresh })), tokens);
    await page.goto(`/dm/${id}`);
    return page;
  };
  const a = await open(org);
  const b = await open(art);
  await a.waitForTimeout(2000);
  const text = 'Can you play from 19:00 on 30 November? The deposit is R250.';
  await a.getByPlaceholder('Type a message...').fill(text);
  await a.getByRole('button', { name: 'Send' }).click();
  await expect(b.getByText(text)).toBeVisible({ timeout: 10000 });
  await a.waitForTimeout(500);
  await a.screenshot({ path: `${SHOTS}/chat-1-sender.png` });
  await b.screenshot({ path: `${SHOTS}/chat-2-receiver.png` });
});
