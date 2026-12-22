const { test, expect } = require('@playwright/test');

test.use({ baseURL: 'https://foxbox.com' });

// Regression smoke tests for three internal refactor tickets.
// These tests verify that the user-facing site is unaffected by:
//   - FOX2-146: TypeScript type refactor for menuData and footer
//   - FOX2-144: Consolidation of duplicate NavLink, Testimonial, and CTA components
//   - FOX2-143: Migration from dual styled-components + Tailwind color palettes to one system
//
// All tests should PASS before AND after the PRs are deployed — they guard
// against regressions introduced during the internal refactors.

// ---------------------------------------------------------------------------
// SC51 — FOX2-146: menuData and footer typed throughout layouts
// Typing previously-unknown props can cause runtime crashes if a type mismatch
// surfaces at build time and the component silently receives undefined.
// ---------------------------------------------------------------------------
test.describe('SC51 - Nav and Footer Render After TypeScript Refactor (FOX2-146)', () => {
    const KEY_PAGES = [
        { label: 'homepage', path: '/' },
        { label: '/about', path: '/about' },
        { label: '/case-studies', path: '/case-studies' },
        { label: '/blog', path: '/blog' },
        { label: '/product-lab', path: '/product-lab' },
    ];

    KEY_PAGES.forEach(({ label, path }, i) => {
        test(`SC51-TC${String(i + 1).padStart(2, '0')} - Nav hamburger button and footer render on ${label}`, async ({ page }) => {
            await page.goto(path);
            await page.waitForLoadState('domcontentloaded');

            // Menu button — driven by menuData in the layout
            await expect(
                page.getByRole('button', { name: 'Menu' }),
                `Nav menu button missing on ${label} — menuData may be undefined after type refactor`
            ).toBeVisible();

            // Footer — driven by footer prop in the layout
            await expect(
                page.locator('footer'),
                `Footer missing on ${label} — footer prop may be undefined after type refactor`
            ).toBeVisible();
        });
    });
});

// ---------------------------------------------------------------------------
// SC52 — FOX2-144: Duplicate component consolidation
// PR drops dead Testimonial variants and shares getStaticProps between
// pages/services/[...slug].tsx and pages/events/[...slug].tsx.
// ---------------------------------------------------------------------------
test.describe('SC52 - Key Pages Still Render After Component Consolidation (FOX2-144)', () => {
    test('SC52-TC01 - /about page testimonial section is visible', async ({ page }) => {
        await page.goto('/about');
        await page.waitForLoadState('domcontentloaded');

        // The testimonial blockquote must still render after dead variants are removed
        const testimonial = page.locator('blockquote, [class*="testimonial"], [class*="Testimonial"]').first();
        await expect(
            testimonial,
            'Testimonial section missing on /about — component consolidation may have dropped the active variant'
        ).toBeVisible();
    });

    test('SC52-TC02 - /services/healthcare page loads without error', async ({ page }) => {
        await page.goto('/services/healthcare');
        await page.waitForLoadState('domcontentloaded');

        // Shared getStaticProps must still return valid data for the services template
        await expect(
            page.getByText(/page not found/i),
            '/services/healthcare rendered "Page Not Found" — shared getStaticProps may have broken the services route'
        ).not.toBeVisible();

        // /services/healthcare has two nested <main> elements (outer #page-wrap + inner)
        await expect(
            page.locator('main').first(),
            '/services/healthcare should render a main content area'
        ).toBeVisible();
    });

    test('SC52-TC03 - /culture page loads without error', async ({ page }) => {
        await page.goto('/culture');
        await page.waitForLoadState('domcontentloaded');

        await expect(
            page.getByText(/page not found/i),
            '/culture rendered "Page Not Found" — getStaticProps refactor may have broken this custom page route'
        ).not.toBeVisible();

        await expect(page.locator('main').first()).toBeVisible();
    });
});

// ---------------------------------------------------------------------------
// SC53 — FOX2-143: Dual color palettes consolidated into one system
// Both palettes (styled-components colors.js + Tailwind a-navy/a-orange) resolved
// to the same hex values — no visual drift expected before or after the migration.
// These tests assert that the brand orange and navy colours still appear on the page.
// ---------------------------------------------------------------------------
test.describe('SC53 - Brand Colors Intact After Palette Consolidation (FOX2-143)', () => {
    test('SC53-TC01 - Homepage case study sections have the brand dark background (not white)', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');

        // The CaseSection components use a dark navy background (rgb(47, 63, 86) or similar).
        // If the palette migration accidentally dropped the styled-component colour, these
        // sections would render as white/transparent. Verify at least one dark-background
        // section exists.
        const hasDarkSection = await page.evaluate(() => {
            const isDark = (color) => {
                const m = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
                if (!m) return false;
                const [, r, g, b] = m.map(Number);
                return (r + g + b) < 300; // dark = low total brightness
            };
            return Array.from(document.querySelectorAll('section'))
                .some(el => isDark(getComputedStyle(el).backgroundColor));
        });

        expect(
            hasDarkSection,
            'No dark-background section found on homepage — brand navy colour may have been lost during palette migration'
        ).toBe(true);
    });

    test('SC53-TC02 - Homepage CTA elements are visible and styled', async ({ page }) => {
        await page.goto('/');
        await page.waitForLoadState('domcontentloaded');

        // At least one "See the case study" or "CHAT WITH US" CTA must be visible —
        // confirms that CTA styled-component variants survived the consolidation.
        const ctaLink = page.getByRole('link', { name: /see the case study/i }).first();
        await expect(
            ctaLink,
            'No "See the case study" CTA link found on homepage — CTA component may have been broken by consolidation'
        ).toBeVisible();
    });

    test('SC53-TC03 - /about page has consistent brand styling (not unstyled/white)', async ({ page }) => {
        await page.goto('/about');
        await page.waitForLoadState('domcontentloaded');

        // If all styles were dropped, the body background would be white (rgb(255,255,255))
        // and all text would be black. Check that at least one non-white background exists.
        const hasNonWhiteBackground = await page.evaluate(() => {
            return Array.from(document.querySelectorAll('section, div, header, footer'))
                .some(el => {
                    const bg = getComputedStyle(el).backgroundColor;
                    return bg !== 'rgba(0, 0, 0, 0)' && bg !== 'rgb(255, 255, 255)' && bg !== 'transparent';
                });
        });

        expect(
            hasNonWhiteBackground,
            'No coloured background sections found on /about — brand colours may have been dropped during palette migration'
        ).toBe(true);
    });
});
