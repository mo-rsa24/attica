import {test, expect} from '@playwright/test';

// Synthetic API only. Run with an isolated Vite-only config, without global-setup.
for (const width of [1280, 390]) {
  for (const day of [0, 6]) {
    test(`evening popover stays bounded with long errors and keyboard at ${width}px day ${day}`, async ({page}) => {
      await page.setViewportSize({width, height: 720});
      const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
      const token = `${encode({alg: 'HS256'})}.${encode({user_id: 1, exp: 4102444800})}.synthetic`;
      await page.addInitScript(token => {
        localStorage.setItem('tokens', JSON.stringify({access: token, refresh: token}));
        localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
      }, token);
      let saves = 0;
      await page.route(url => url.pathname.startsWith('/api/'), async route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/api/accounts/me/') {
          await route.fulfill({json: {id: 1, username: 'synthetic-organizer', roles: ['EVENT_ORGANIZER']}});
        } else if (url.pathname === '/api/events/event-drafts/' && route.request().method() === 'POST') {
          saves++;
          await route.fulfill({status: 503, json: {detail: 'Synthetic save refusal'}});
        } else await route.fulfill({json: []});
      });
      await page.goto('/events/new');
      await page.getByRole('button', {name: 'Next week'}).click();
      if (width === 390) await page.locator(`[data-day="${day}"]`).click();
      await page.locator(`[data-slot="${day}-23"]`).click();
      const dialog = page.getByRole('dialog', {name: /New event/});
      await dialog.getByLabel('Event name').fill('Synthetic evening');
      await dialog.getByLabel('Event name').press('Enter');
      await expect(dialog.getByRole('alert')).toBeVisible();
      expect(saves).toBe(1);
      // Exercise content growth independently of the server's short generic error copy.
      await dialog.getByRole('alert').evaluate(el => { el.textContent = 'Synthetic long error. '.repeat(100); });
      await page.setViewportSize({width, height: 460});
      await expect.poll(async () => {
        const box = await dialog.boundingBox();
        return Boolean(box && box.y >= 0 && box.y + box.height <= 461);
      }).toBe(true);
      const later = dialog.getByRole('button', {name: 'Save for later'});
      await later.focus();
      await later.press('Tab');
      await expect(dialog.getByRole('button', {name: 'Continue'})).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(dialog.getByRole('button', {name: 'Close', exact: true})).toBeFocused();
      await later.focus();
      await page.keyboard.press('Enter');
      await expect.poll(() => saves).toBe(2);
      await expect(later).toBeEnabled();
      await expect(later).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(page.locator(`[data-slot="${day}-23"]`)).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
