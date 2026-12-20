import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

async function openWorkspace(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(E2E_ORGANIZER.username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/events/new');
  await expect(page.getByRole('main', { name: 'Week calendar' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Next week' }).click();
}

/** Earlier runs leave drafts behind, so walk forward to a week where this slot is uncovered. */
async function goToFreeWeek(page: Page, day: number, hour: number) {
  let weeksAhead = 1;
  for (; weeksAhead < 80; weeksAhead += 1) {
    await page.locator(`[data-day="${day}"]`).click();
    const covered = await page.locator(`[data-slot="${day}-${hour}"]`).evaluate((slot) => {
      const box = slot.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) !== slot;
    });
    if (!covered) return weeksAhead;
    await page.getByRole('button', { name: 'Next week' }).click();
  }
  throw new Error('no free week found');
}

test('a live event can be updated and required values are checked', async ({ page }) => {
  await openWorkspace(page, 1280, 800);
  await goToFreeWeek(page, 3, 17);
  await page.getByRole('button', { name: 'Add an event on Thursday at 17:00' }).click();
  const popover = page.getByRole('dialog', { name: /New event/ });
  const name = `Live edit ${Date.now()}`;
  await popover.getByLabel('Event name').fill(name);
  await popover.getByLabel('Expected guests').fill('120');
  await popover.getByRole('button', { name: 'Continue' }).click();
  const panel = page.getByRole('complementary', { name: 'Event details' });
  await panel.getByLabel('Description').fill('Before updating.');
  await panel.getByRole('button', { name: 'Next: Where' }).click();
  await panel.getByLabel('Address', { exact: true }).fill('12 Main Road, Sandton');
  await panel.getByLabel('Province').selectOption('Gauteng');
  await panel.getByRole('button', { name: 'Review and publish' }).click();
  await panel.getByRole('button', { name: 'Publish now' }).click();
  await expect(panel.getByRole('status').first()).toHaveText('Published');
  await panel.getByRole('button', { name: 'Close event details' }).click();
  await page.getByRole('button', { name: new RegExp(`${name}, published`) }).click();
  const banner = panel.getByText('You are editing a live event. Guests see your changes when you press Update live event.');
  await expect(banner).toBeVisible();
  await expect(banner.locator('..')).toHaveClass(/bg-status-waiting-surface/);
  const about = panel.getByRole('button', { name: /^About the event/ });
  if ((await about.getAttribute('aria-expanded')) !== 'true') await about.click();
  await panel.getByLabel('Description').fill('After updating.');
  await panel.getByRole('button', { name: 'Update live event' }).click();
  await expect(panel.getByRole('status').first()).toHaveText('Updated');
  await panel.getByRole('button', { name: /^When and guests/ }).click();
  await panel.getByLabel('Expected guests').fill('');
  const refused = page.waitForResponse((r) => r.url().endsWith('/publish/'));
  await panel.getByRole('button', { name: 'Update live event' }).click();
  const response = await refused;
  expect(response.status()).toBe(400);
  const reasons = Object.values(await response.json()).flat().filter((value) => typeof value === 'string');
  expect(reasons.length).toBeGreaterThan(0);
  for (const reason of reasons) await expect(panel.getByRole('alert')).toContainText(reason as string);
});
