import {test, expect, type Page} from '@playwright/test';

// Artist detail route, portrait states only (provider-view build spec, "How media behaves" > Face):
// no picture, or a picture that fails to load, shows initials on a dark circle and never a stock photo.
// Every API response and image here is synthetic. No backend is needed.
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = `${encode({alg: 'HS256', typ: 'JWT'})}.${encode({user_id: 71, exp: 4102444800})}.fixture`;
const BROKEN_IMAGE = '/media/fixture/missing-portrait.jpg';

const artistFixture = (profileImage: string | null) => ({
    id: 501,
    owner: 99,
    name: 'Fixture Sample Artist',
    bio: 'Synthetic profile for portrait fallback checks.',
    profile_image: profileImage,
    follower_count: 0,
    is_following: false,
    availability: {},
});

async function openArtist(page: Page, profileImage: string | null) {
    const stockRequests: string[] = [];
    await page.addInitScript(value => {
        localStorage.setItem('tokens', JSON.stringify({access: value, refresh: value}));
        localStorage.setItem('currentRole', 'EVENT_ORGANIZER');
    }, token);
    await page.route(url => url.hostname === 'placehold.co' || url.hostname.endsWith('unsplash.com'), async route => {
        stockRequests.push(route.request().url());
        await route.abort();
    });
    await page.route(url => url.pathname.startsWith('/media/'), route => route.fulfill({status: 404, body: ''}));
    await page.route(url => url.pathname.startsWith('/api/'), async route => {
        const path = new URL(route.request().url()).pathname;
        let body: unknown = [];
        if (path === '/api/accounts/me/') body = {id: 71, username: 'fixture-viewer', roles: ['EVENT_ORGANIZER']};
        if (path === '/api/artists/artists/501/') body = artistFixture(profileImage);
        if (path === '/api/artists/artists/501/posts/') {
            body = [{id: 1, content: 'Synthetic post', image: null, created_at: '2026-11-01T10:00:00Z'}];
        }
        if (path === '/api/accounts/social-posts/') body = {results: [], has_more: false};
        await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(body)});
    });
    await page.goto('/artists/501');
    await expect(page.getByRole('heading', {name: 'Fixture Sample Artist'})).toBeVisible();
    return stockRequests;
}

async function expectInitialsFallback(page: Page) {
    const avatars = page.getByTestId('artist-avatar-initials');
    const header = avatars.first();
    await expect(header).toBeVisible();
    await expect(header).toHaveText('FA');
    await expect(header).toHaveAttribute('aria-label', 'Fixture Sample Artist');
    const style = await header.evaluate(el => {
        const s = getComputedStyle(el);
        return {radius: s.borderRadius, bg: s.backgroundColor};
    });
    expect(style.radius).not.toBe('0px');
    const [r, g, b] = (style.bg.match(/\d+/g) || []).map(Number);
    expect(Math.max(r, g, b)).toBeLessThan(64);

    await page.getByRole('button', {name: 'FEED'}).click();
    await expect(avatars).toHaveCount(3);
    await expect(avatars.nth(1)).toHaveText('FA');
    await expect(avatars.nth(2)).toHaveText('FA');
    await expect(page.locator('img[alt="Fixture Sample Artist"]')).toHaveCount(0);
}

test('artist with no portrait shows initials on a dark circle and requests no stock image', async ({page}) => {
    const stockRequests = await openArtist(page, null);
    await expectInitialsFallback(page);
    expect(stockRequests).toEqual([]);
});

test('artist whose portrait fails to load falls back to initials and requests no stock image', async ({page}) => {
    const stockRequests = await openArtist(page, BROKEN_IMAGE);
    await expectInitialsFallback(page);
    expect(stockRequests).toEqual([]);
});
