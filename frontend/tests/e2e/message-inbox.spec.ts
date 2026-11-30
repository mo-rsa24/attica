import {test, expect, type Page} from '@playwright/test';

// Pending supervisor wiring: /dm -> requireAuth(<MessageInboxPage/>).
// These tests deliberately fail until that route exists. Use an isolated frontend;
// all API responses are synthetic. No backend or room creation is needed.
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = `${encode({alg: 'HS256', typ: 'JWT'})}.${encode({user_id: 71, exp: 4102444800})}.fixture`;
const longName = `fixture-provider-${'long-name-'.repeat(20)}`;
const rooms = [
    {id: 901, organizer: 71, organizer_username: 'fixture-self', vendor: 72,
        vendor_username: longName, event: 81, event_name: 'Synthetic evening', messages: []},
    {id: 902, organizer: 73, organizer_username: 'fixture-counterpart', vendor: 71,
        vendor_username: 'fixture-self', event: null, messages: []},
];
type Reply = {status: number; body: unknown};
async function fixtures(page: Page, reply: () => Promise<Reply>, signedIn = true) {
    const calls: string[] = [];
    if (signedIn) await page.addInitScript(value => {
        localStorage.setItem('tokens', JSON.stringify({access: value, refresh: value}));
        localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
    }, token);
    await page.route(url => url.pathname.startsWith('/api/'), async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        calls.push(`${request.method()} ${path}`);
        let answer: Reply = {status: 200, body: []};
        if (path === '/api/accounts/me/') answer.body = {id: 71, username: 'fixture-self', roles: ['EVENT_ORGANIZER']};
        if (path === '/api/chat/rooms/list/') {
            expect(request.method()).toBe('GET');
            expect(request.headers().authorization).toBe(`Bearer ${token}`);
            answer = await reply();
        }
        await route.fulfill({status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body)});
    });
    return calls;
}

for (const width of [1280, 390]) {
    test.describe(`message inbox at ${width}px`, () => {
        test.use({viewport: {width, height: 900}});

        test('lists both participant sides with existing links and keyboard access, without writes', async ({page}) => {
            const calls = await fixtures(page, async () => ({status: 200, body: rooms}));
            await page.goto('/dm');
            const list = page.getByRole('region', {name: 'Conversations'});
            const links = list.getByRole('link');
            await expect(links).toHaveCount(2);
            await expect(links.nth(0)).toContainText(longName);
            await expect(links.nth(0)).toContainText('Synthetic evening');
            await expect(links.nth(0)).toHaveAttribute('href', '/dm/901');
            await expect(links.nth(1)).toContainText('fixture-counterpart');
            await expect(links.nth(1)).toHaveAttribute('href', '/dm/902');
            await expect(list).not.toContainText('fixture-self');
            await links.nth(0).focus();
            await page.keyboard.press('Tab');
            await expect(links.nth(1)).toBeFocused();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
            const chatCalls = calls.filter(call => call.includes('/api/chat/'));
            expect(chatCalls.length).toBeGreaterThan(0);
            expect(chatCalls.every(call => call === 'GET /api/chat/rooms/list/')).toBe(true);
            expect(calls.every(call => call.startsWith('GET '))).toBe(true);
        });

        test('loading becomes genuinely empty only after successful response', async ({page}) => {
            let release!: () => void;
            const gate = new Promise<void>(resolve => { release = resolve; });
            await fixtures(page, async () => { await gate; return {status: 200, body: []}; });
            await page.goto('/dm');
            const list = page.getByRole('region', {name: 'Conversations'});
            await expect(list.getByRole('status')).toContainText('Loading');
            await expect(page.getByText('No conversations yet')).toHaveCount(0);
            release();
            await expect(page.getByRole('heading', {name: 'No conversations yet'})).toBeVisible();
        });

        for (const status of [401, 403, 500, 200]) {
            test(`failed or malformed response (${status}) offers retry without claiming empty`, async ({page}) => {
                let recovered = false;
                await fixtures(page, async () => recovered
                    ? {status: 200, body: rooms}
                    : {status, body: {detail: 'Synthetic failure'}});
                await page.goto('/dm');
                await expect(page.getByRole('alert')).toContainText('We could not load your conversations');
                await expect(page.getByText('No conversations yet')).toHaveCount(0);
                recovered = true;
                await page.getByRole('button', {name: 'Try again'}).click();
                await expect(page.getByRole('region', {name: 'Conversations'}).getByRole('link')).toHaveCount(2);
                await expect(page.getByRole('alert')).toHaveCount(0);
            });
        }

        test('logged-out route redirects to login without requesting rooms', async ({page}) => {
            const calls = await fixtures(page, async () => ({status: 200, body: rooms}), false);
            await page.goto('/dm');
            await expect(page).toHaveURL(/\/login$/);
            expect(calls.some(call => call.includes('/api/chat/'))).toBe(false);
        });
    });
}
