import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
for (const width of [320, 390, 768, 1440]) {
    test(`profile at ${width}px`, async ({page}) => {
        await page.setViewportSize({width, height: 900});
        const requests: string[] = [];
        await mock(page, 'ready', requests);
        await page.goto('/tests/fixtures/organizer-profile/index.html?self');
        await expect(page.getByRole('heading', {level: 1})).toHaveText('Synthetic Organizer');
        const edit = page.getByRole('link', {name: 'Edit profile'});
        await expect(edit).toHaveAttribute('href', '/profile/edit');
        await expect(page.locator('article')).toHaveCount(1);
        await expect(page.getByText('4 likes')).toBeVisible();
        await expect(page.getByText('2 comments')).toBeVisible();
        await expect(page.getByText('private@example.invalid')).toHaveCount(0);
        expect(requests).toHaveLength(2);
        expect(requests.some(url => url.endsWith('/api/accounts/users/901/'))).toBe(true);
        const posts = new URL(requests.find(url => url.includes('social-posts'))!);
        expect(Object.fromEntries(posts.searchParams)).toEqual({user_id: '901', limit: '20'});
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await edit.focus();
        expect(await edit.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
        await page.screenshot({path: `/tmp/organizer-profile-${width}.png`, fullPage: true});
    });
}
for (const state of ['empty', 'error', 'loading', 'broken', 'array', 'missing']) {
    test(`${state}, other viewer`, async ({page}) => {
        await mock(page, state, []);
        await page.goto('/tests/fixtures/organizer-profile/index.html');
        if (state === 'loading') await expect(page.getByRole('status')).toContainText('Loading profile');
        else if (state === 'error' || state === 'missing') {
            await expect(page.getByRole('alert')).toHaveText(state === 'error' ? 'Could not load this profile.' : 'Profile not found.');
            await expect(page.getByRole('link', {name: 'Back to home'})).toHaveAttribute('href', '/');
        } else if (state === 'empty') await expect(page.getByRole('status')).toHaveText('No posts yet.');
        else {
            await expect(page.locator('article')).toHaveCount(1);
            await expect(page.locator('.op-avatar').first()).toHaveText('SO');
        }
        await expect(page.getByRole('link', {name: 'Edit profile'})).toHaveCount(0);
    });
}
async function mock(page: Page, state: string, requests: string[]) {
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.pathname.startsWith('/api/')) {
            requests.push(url.href);
            if (state === 'loading') return;
            const posts = [{id: 71, text: 'Synthetic post\n' + 'LongContent'.repeat(30), created_at: '2026-11-01T12:00:00Z', image: null, like_count: 4, comment_count: 2}];
            const body = url.pathname.includes('social-posts')
                ? (state === 'empty' ? [] : state === 'array' ? posts : {results: posts})
                : state === 'missing' ? null : {id: 901, first_name: 'Synthetic', last_name: 'Organizer', username: 'synthetic_organizer', roles: ['EVENT_ORGANIZER', 'SERVICE_PROVIDER'], profile_picture: state === 'broken' ? '/media/missing.png' : null, email: 'private@example.invalid'};
            return route.fulfill({status: state === 'error' ? 500 : 200, json: body});
        }
        if (url.pathname.startsWith('/media/')) return route.fulfill({status: 404, body: ''});
        if (url.origin === 'http://127.0.0.1:5197') {
            if (!process.env.ORGANIZER_FIXTURE_DIST) return route.continue();
            const contentType = url.pathname.endsWith('.js') ? 'text/javascript' : url.pathname.endsWith('.css') ? 'text/css' : 'text/html';
            return route.fulfill({contentType, body: await readFile(join(process.env.ORGANIZER_FIXTURE_DIST, url.pathname))});
        }
        return route.abort();
    });
}
