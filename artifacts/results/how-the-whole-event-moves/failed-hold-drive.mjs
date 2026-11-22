// Drives the wizard's review and publish screens for the failed-hold case in a real browser.
// Usage: node failed-hold-drive.mjs <session.json> <output-folder>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire('/home/molef/Work/attica/frontend/package.json');
const { chromium } = require('@playwright/test');

const [sessionPath, out] = process.argv.slice(2);
const session = JSON.parse(readFileSync(sessionPath, 'utf8'));
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.addInitScript((tokens) => localStorage.setItem('tokens', JSON.stringify(tokens)), session.tokens);
const page = await context.newPage();
const failed = [];
page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400) failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });

await page.goto(`http://localhost:5173/listing/${session.draft}/review`, { waitUntil: 'domcontentloaded' });
const publishListing = page.getByRole('button', { name: /publish listing/i });
await publishListing.waitFor({ timeout: 30000 });
await publishListing.click();
const modal = page.locator('div.fixed.inset-0.z-50');
await modal.getByText('Ready to publish?').waitFor({ timeout: 15000 });
await modal.getByText(session.resource).first().waitFor({ timeout: 15000 });
const modalText = (await modal.innerText()).replace(/\s+/g, ' ');
await page.screenshot({ path: join(out, 'failed-hold-1-review-says-confirmed.png') });

const [response] = await Promise.all([
  page.waitForResponse((r) => r.url().includes(`/event-drafts/${session.draft}/publish/`) && r.request().method() === 'POST'),
  modal.getByRole('button', { name: /publish now/i }).click(),
]);
const body = await response.json();
await modal.waitFor({ state: 'detached', timeout: 15000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: join(out, 'failed-hold-2-after-publish.png') });
const afterText = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const warning = afterText.match(/[^.]{0,50}(no booking|not booked|not confirmed|could not|couldn't|skipped|was refused|hold failed|hold expired|unavailable)[^.]{0,50}/i);

const result = {
  resource_shown_under_confirmed: /Confirmed/.test(modalText) && modalText.includes(session.resource),
  hold_before_publish: session.hold,
  publish_status: response.status(),
  booking_publish_summary: body.booking_publish_summary,
  page_badge_published: /Published|Live/.test(afterText),
  warning_on_page_after_publish: warning ? warning[0] : null,
  failed_api_calls: failed,
};
writeFileSync(join(out, 'failed-hold-screen.json'), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
await browser.close();
