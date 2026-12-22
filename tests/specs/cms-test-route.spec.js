const { test, expect } = require('@playwright/test');

test.use({ baseURL: 'https://foxbox.com' });

// FOX2-139: Remove cms-test debug route from production
// pages/cms-test/[[...slug]].tsx was a debug/staging page deployed and publicly
// accessible in production. After deletion the route must return 404.
//
// NOTE: These tests are EXPECTED TO FAIL on production until FOX2-139 (PR #298)
// is merged and deployed. They serve as the acceptance criteria for that PR.
test.describe('SC49 - cms-test Debug Route Removed (FOX2-139)', () => {
    test('SC49-TC01 - /cms-test returns HTTP 404 (route deleted)', async ({ request }) => {
        test.fail(); // FOX2-139 fix not yet deployed to production
        const res = await request.get('/cms-test', { maxRedirects: 5 });
        expect(
            res.status(),
            '/cms-test must return 404 — the debug route should be deleted from production'
        ).toBe(404);
    });

    test('SC49-TC02 - /cms-test/any-slug returns HTTP 404 (catchall route deleted)', async ({ request }) => {
        test.fail(); // FOX2-139 fix not yet deployed to production
        const res = await request.get('/cms-test/some-slug', { maxRedirects: 5 });
        expect(
            res.status(),
            '/cms-test/some-slug must return 404 — the [[...slug]] catchall route should be deleted'
        ).toBe(404);
    });

    test('SC49-TC03 - /cms-test renders "Page Not Found" in the browser (not accessible content)', async ({ page }) => {
        await page.goto('/cms-test');
        await page.waitForLoadState('domcontentloaded');

        // Whether the server returns 404 or 200, the rendered page must not show
        // real CMS debug content — a not-found UI must be displayed instead.
        await expect(
            page.getByText(/page not found/i),
            '/cms-test should render the "Page Not Found" UI, not debug CMS content'
        ).toBeVisible();
    });
});
