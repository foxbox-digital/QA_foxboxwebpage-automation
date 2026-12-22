const { test, expect } = require('@playwright/test');

test.use({ baseURL: 'https://foxbox.com' });

// FOX2-182: Fix Home Chef case study description overflow on mobile
// Bug: Home Chef case study card description text extended beyond its card
// boundary when viewed on mobile (observed in Galaxy Z Fold 5 emulation).
// Fix: close mobile gradient block in styles (CaseSection component).
//
// NOTE: These tests are EXPECTED TO FAIL on production until FOX2-182 (PR #293)
// is merged and deployed. They serve as the acceptance criteria for that PR.
test.describe('SC50 - Home Chef Mobile Card Overflow (FOX2-182)', () => {
    async function checkHomeChefOverflow(page) {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');

        return page.evaluate(() => {
            // The Home Chef description is rendered inside a <cite> element by CaseSection.
            // Also fall back to p/span/div in case the markup changes.
            const candidates = Array.from(document.querySelectorAll('cite, p, span'));
            const descEl = candidates.find(el =>
                el.textContent.includes('How we helped Home Chef')
            );
            if (!descEl) return { found: false };

            // Walk up to the card / list-item container
            const card = descEl.closest('li, article, [class*="card"], [class*="Card"], [class*="case"], [class*="Case"]');
            if (!card) return { found: true, cardFound: false };

            const cardRect = card.getBoundingClientRect();
            const descRect = descEl.getBoundingClientRect();

            // Allow a 2px tolerance for rounding
            const overflowsBottom = descRect.bottom > cardRect.bottom + 2;
            const overflowsRight = descRect.right > cardRect.right + 2;

            return {
                found: true,
                cardFound: true,
                overflowsBottom,
                overflowsRight,
                descBottom: Math.round(descRect.bottom),
                cardBottom: Math.round(cardRect.bottom),
                descRight: Math.round(descRect.right),
                cardRight: Math.round(cardRect.right),
            };
        });
    }

    test('SC50-TC01 - Home Chef description does not overflow its card on Galaxy Z Fold 5 (344px)', async ({ page }) => {
        await page.setViewportSize({ width: 344, height: 882 });
        const result = await checkHomeChefOverflow(page);

        expect(result.found, 'Could not find Home Chef description text on homepage').toBe(true);
        if (result.cardFound) {
            expect(
                result.overflowsBottom,
                `Home Chef description bottom (${result.descBottom}px) overflows card boundary (${result.cardBottom}px) at 344px viewport`
            ).toBe(false);
            expect(
                result.overflowsRight,
                `Home Chef description right edge (${result.descRight}px) overflows card boundary (${result.cardRight}px) at 344px viewport`
            ).toBe(false);
        }
    });

    test('SC50-TC02 - Home Chef description does not overflow its card on iPhone 14 Pro (390px)', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const result = await checkHomeChefOverflow(page);

        expect(result.found, 'Could not find Home Chef description text on homepage').toBe(true);
        if (result.cardFound) {
            expect(
                result.overflowsBottom,
                `Home Chef description bottom (${result.descBottom}px) overflows card boundary (${result.cardBottom}px) at 390px viewport`
            ).toBe(false);
            expect(
                result.overflowsRight,
                `Home Chef description right edge (${result.descRight}px) overflows card boundary (${result.cardRight}px) at 390px viewport`
            ).toBe(false);
        }
    });
});
