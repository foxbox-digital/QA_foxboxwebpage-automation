const { test, expect } = require('@playwright/test');

test.use({ baseURL: 'https://foxbox.com' });

// FOX2-201: Remove "Work" column from nav menu and fix divider width
// Acceptance criteria:
//   1. Work column removed from nav menu (desktop and mobile)
//   2. Company and Solutions columns stay
//   3. Divider spans full content width
//   4. Case studies still reachable via Company > Case Studies
//
// NOTE: These tests are EXPECTED TO FAIL on production until FOX2-201 (PR #294)
// is merged and deployed. They serve as the acceptance criteria for that PR.
// SC15 tests (WORK links) in navigation.spec.js will need updating after deploy.
test.describe('SC47 - Nav Work Column Removed (FOX2-201)', () => {
    async function openNavMenu(page) {
        await page.getByRole('button', { name: 'Menu' }).click();
        await page.waitForTimeout(500); // slide-in animation
    }

    test('SC47-TC01 - "Work" column heading is not present in the nav menu', async ({ page }) => {
        test.fail(); // FOX2-201 fix not yet deployed to production
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');
        await openNavMenu(page);

        // The Work column heading must not be visible after removal
        const workHeading = page.getByText(/^WORK$/i);
        await expect(workHeading).not.toBeVisible();
    });

    test('SC47-TC02 - "Company" column heading is visible in the nav menu', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');
        await openNavMenu(page);

        await expect(page.getByText(/^COMPANY$/i)).toBeVisible();
    });

    test('SC47-TC03 - "Solutions" column heading is visible in the nav menu', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');
        await openNavMenu(page);

        await expect(page.getByText(/^SOLUTIONS$/i)).toBeVisible();
    });

    test('SC47-TC04 - Case Studies link is reachable via the Company column in the nav menu', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');
        await openNavMenu(page);

        // The Company column must still contain a Case Studies link after Work is removed
        const caseStudiesLink = page.locator('nav').getByRole('link', { name: 'Case Studies', exact: true });
        await expect(caseStudiesLink).toBeVisible();
        await expect(caseStudiesLink).toHaveAttribute('href', '/case-studies');
    });

    test('SC47-TC05 - Nav menu divider hr spans the full width of the menu content area', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');
        await openNavMenu(page);

        const result = await page.evaluate(() => {
            const hr = document.querySelector('nav hr');
            if (!hr) return null;
            const hrWidth = hr.getBoundingClientRect().width;
            // Walk up to the closest layout container to compare widths
            const container = hr.parentElement;
            const containerWidth = container ? container.getBoundingClientRect().width : 0;
            return { hrWidth: Math.round(hrWidth), containerWidth: Math.round(containerWidth) };
        });

        expect(result, 'Could not find <hr> element inside the nav menu').not.toBeNull();
        // The divider must span at least 90% of its parent container
        expect(
            result.hrWidth,
            `Divider (${result.hrWidth}px) should span at least 90% of container (${result.containerWidth}px)`
        ).toBeGreaterThanOrEqual(result.containerWidth * 0.9);
    });
});
