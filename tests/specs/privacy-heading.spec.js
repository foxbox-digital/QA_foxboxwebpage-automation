const { test, expect } = require('@playwright/test');

test.use({ baseURL: 'https://foxbox.com' });

// FOX2-149: Fix privacy page heading hierarchy
// Bug: h3 section headings appeared before the h2 "Privacy Policy" heading,
// reversing the correct document outline. Screen readers and search engines
// were misinterpreting the hierarchy.
//
// NOTE: These tests are EXPECTED TO FAIL on production until FOX2-149 (PR #300)
// is merged and deployed. They serve as the acceptance criteria for that PR.
test.describe('SC48 - Privacy Page Heading Hierarchy (FOX2-149)', () => {
    test('SC48-TC01 - No h3 appears before the first h2 in the privacy page body', async ({ page }) => {
        test.fail(); // FOX2-149 fix not yet deployed to production
        await page.goto('/privacy');
        await page.waitForLoadState('domcontentloaded');

        // Collect all h2 and h3 elements from the main content in document order.
        // A valid hierarchy requires that an h2 appears before any h3 — if an h3
        // precedes the first h2, the outline is broken.
        const firstH3BeforeH2 = await page.evaluate(() => {
            const headings = Array.from(document.querySelectorAll('main h2, main h3'));
            let sawH2 = false;
            for (const h of headings) {
                if (h.tagName === 'H2') { sawH2 = true; }
                if (h.tagName === 'H3' && !sawH2) {
                    return h.textContent.trim().slice(0, 80);
                }
            }
            return null;
        });

        expect(
            firstH3BeforeH2,
            `Heading hierarchy bug: h3 "${firstH3BeforeH2}" appears before any h2 on /privacy-policy`
        ).toBeNull();
    });

    test('SC48-TC02 - "Privacy Policy" section is rendered as an h2 element', async ({ page }) => {
        await page.goto('/privacy');
        await page.waitForLoadState('domcontentloaded');

        // After the fix the "Privacy Policy" section heading must be an h2 (not buried
        // in an incorrect level) and must be visible to assistive technology.
        const privacyPolicyH2 = page.locator('main h2').filter({ hasText: /Privacy Policy/i });
        await expect(privacyPolicyH2).toBeVisible();
    });

    test('SC48-TC03 - Section headings render at the correct level (h2 or h3, not mixed incorrectly)', async ({ page }) => {
        test.fail(); // FOX2-149 fix not yet deployed to production
        await page.goto('/privacy');
        await page.waitForLoadState('domcontentloaded');

        // Collect the sequence of heading tags inside main and verify they never
        // jump from h1/h2 directly to h3 without a parent h2 having appeared first.
        const hierarchyViolation = await page.evaluate(() => {
            const headings = Array.from(document.querySelectorAll('main h1, main h2, main h3'));
            const levels = headings.map(h => parseInt(h.tagName[1], 10));
            for (let i = 1; i < levels.length; i++) {
                // A jump of more than 1 level (e.g., h1 → h3) is a hierarchy violation
                if (levels[i] - levels[i - 1] > 1) {
                    return `Level jumped from h${levels[i - 1]} to h${levels[i]} at index ${i}`;
                }
            }
            return null;
        });

        expect(
            hierarchyViolation,
            `Heading hierarchy violation on /privacy-policy: ${hierarchyViolation}`
        ).toBeNull();
    });
});
