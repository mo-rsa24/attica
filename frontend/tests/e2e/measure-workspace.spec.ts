/**
 * Measures the calendar workspace with the old wizard's counting rules: one click on a control, one
 * click into a field, two clicks for a native select, timed from the first click to the publish
 * response. A field that already has focus needs no click, so it is counted separately. Skips itself
 * unless WORKSPACE_MEASURE_OUT is set, because it writes to the database behind :8000.
 */
import { writeFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const OUT = process.env.WORKSPACE_MEASURE_OUT;

async function freeWeek(page: Page) {
  for (let week = 0; week < 120; week += 1) {
    const covered = await page.locator('[data-slot="2-18"]').evaluate((slot) => {
      const box = slot.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) !== slot;
    });
    if (!covered) return;
    await page.getByRole('button', { name: 'Next week' }).click();
  }
  throw new Error('no free week');
}

test.describe('create-event workspace friction', () => {
  test.skip(!OUT, 'Launched by hand on a database copy.');
  test.use({ viewport: { width: 1440, height: 900 }, timezoneId: 'Africa/Johannesburg', locale: 'en-ZA' });

  test('required-only path from a calendar slot to the publish response', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('Enter your username').fill(E2E_ORGANIZER.username);
    await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/events/new');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Next week' }).click();
    await freeWeek(page);
    await page.waitForTimeout(1_000);

    const log: { kind: string; label: string }[] = [];
    const questions: string[] = [];
    const press = async (target: Locator, label: string, kind = 'control') => {
      await target.click();
      log.push({ kind, label });
    };
    const typed = async (target: Locator, value: string, label: string) => {
      await expect(target).toBeFocused();
      await target.fill(value);
      log.push({ kind: 'already-focused', label });
      questions.push(label);
    };

    const started = performance.now();
    await press(page.locator('[data-slot="2-18"]'), 'calendar slot');
    questions.push('start date', 'start time');
    const popover = page.getByRole('dialog', { name: /New event/ });
    const eventName = `Friction workspace ${Date.now()}`;
    await typed(popover.getByLabel('Event name'), eventName, 'event name');
    await press(popover.getByLabel('Expected guests'), 'into expected guests', 'field');
    await popover.getByLabel('Expected guests').fill('250');
    questions.push('expected guests');
    await press(popover.getByRole('button', { name: 'Continue' }), 'Continue');

    const panel = page.getByRole('complementary', { name: 'Event details' });
    await typed(panel.getByLabel('Description'), 'A scripted event used to measure the workspace.', 'description');
    await press(panel.getByRole('button', { name: 'Next: Where' }), 'Next: Where');
    await typed(panel.getByLabel('Address'), '12 Main Road, Sandton', 'address');
    // Attica answers this one from the address, so it costs no click and is not a question.
    await expect(panel.getByLabel('Province')).toHaveValue('Gauteng');
    await expect(panel.getByRole('button', { name: 'Ready to publish' })).toBeVisible();
    await press(panel.getByRole('button', { name: 'Review and publish' }), 'Review and publish');
    const publishing = page.waitForResponse((r) => r.url().endsWith('/publish/') && r.request().method() === 'POST');
    await press(panel.getByRole('dialog', { name: 'Ready to publish?' }).getByRole('button', { name: 'Publish now' }), 'Publish now');
    const published = await publishing;
    const seconds = (performance.now() - started) / 1000;
    expect(published.status()).toBe(200);

    const clicks = log.filter((item) => item.kind !== 'already-focused').length;
    writeFileSync(OUT!, JSON.stringify({
      event_name: eventName,
      routes: 1,
      views: ['calendar', 'popover', 'panel', 'review'],
      clicks,
      clicks_if_every_field_needed_one: log.length,
      questions: questions.length,
      question_names: questions,
      seconds: Number(seconds.toFixed(3)),
      log,
    }, null, 2));
  });
});
