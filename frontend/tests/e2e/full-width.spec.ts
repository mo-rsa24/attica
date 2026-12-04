/**
 * Desktop screens use the width beside the side rail: no sideways scroll, nothing
 * under the rail and content across at least 90% of the room. At 390 px there is no
 * sideways scroll and the bottom bar still works.
 *
 * The numbers come from tools/measure-page.cjs, which tools/sweep-screens.cjs also
 * uses for the longer run over every route with made-up data.
 */
import { createRequire } from 'node:module';
import { test, expect, type Page } from '@playwright/test';
import { E2E_ORGANIZER } from './global-setup';

const { measurePage } = createRequire(import.meta.url)('./tools/measure-page.cjs');

// Routes that need no record of their own. /dm is left out of the share check: with no
// conversation open, its right half is one centred line by design.
const ROUTES: Record<string, string[]> = {
  'e2e-organizer': ['/', '/events', '/events/new', '/my-events', '/services', '/artists', '/tours', '/search',
    '/profile/edit', '/me', '/scheduling', '/onboarding', '/dm'],
  'e2e-service': ['/provider-dashboard', '/provider-availability', '/create/service', '/post/create', '/profile/update'],
  'e2e-venue': ['/create/venue', '/my-events'],
  'e2e-artist': ['/create/artist'],
  'e2e-buyer': ['/dashboard/tickets'],
};
const CENTRED = new Set(['/dm']);

async function logIn(page: Page, username: string) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your username').fill(username);
  await page.getByPlaceholder('Enter your password').fill(E2E_ORGANIZER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function settle(page: Page, route: string) {
  await page.goto(route);
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  // Entrance animations move content sideways for under a second.
  await page.waitForTimeout(1500);
}

for (const [username, routes] of Object.entries(ROUTES)) {
  for (const width of [1440, 1920]) {
    test(`${username} screens fill a ${width} px window`, async ({ page }) => {
      test.setTimeout(30_000 + routes.length * 12_000);
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 1080 });
      await logIn(page, username);
      for (const route of routes) {
        await settle(page, route);
        const found = await page.evaluate(measurePage);
        expect.soft(found.hasRail, `${route} has the rail`).toBe(true);
        expect.soft(found.sideways, `${route} sideways scroll`).toBeLessThanOrEqual(0);
        expect.soft(found.underRail, `${route} under the rail`).toEqual([]);
        expect.soft(found.underStrip, `${route} under the top strip`).toBe(false);
        if (!CENTRED.has(route)) expect.soft(found.share, `${route} share of the width`).toBeGreaterThanOrEqual(90);
      }
    });
  }

  test(`${username} screens fit a 390 px phone`, async ({ page }) => {
    test.setTimeout(30_000 + routes.length * 12_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await logIn(page, username);
    for (const route of routes) {
      await settle(page, route);
      const found = await page.evaluate(measurePage);
      expect.soft(found.hasRail, `${route} has no rail`).toBe(false);
      expect.soft(found.sideways, `${route} sideways scroll`).toBeLessThanOrEqual(0);
    }
    await settle(page, '/');
    const bar = page.getByRole('button', { name: 'More' }).locator('..');
    await expect(bar).toBeInViewport();
    await bar.getByRole('link', { name: 'Events' }).click();
    await expect(page).toHaveURL(/\/events$/);
    await bar.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
  });
}
