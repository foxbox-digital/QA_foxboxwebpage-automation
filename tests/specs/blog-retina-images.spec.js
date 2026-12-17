const { test, expect } = require('@playwright/test');

test.use({ baseURL: 'https://foxbox.com' });

// FOX2-237: Serve 2x Sanity sources for blog images
//
// Before the fix: Sanity URL was capped at 1x display width, so the browser's
// 2x srcset entry still received a 1x file → blurry on Retina.
// After the fix:
//   - /blog card images:  Sanity source requested at 1600px (display: 800px)
//   - Article hero:       Sanity source requested at 1920px
//   - Homepage blog cards: Sanity source requested at 1590×1060px
//
// All three placements must also have quality=60 passed to Next.js (single
// lossy compression step — Sanity is fetched at q=100 / lossless).
//
// Test strategy:
//   1. Assert images load (naturalWidth > 0)
//   2. Assert srcset has multiple width descriptors (proves responsive setup)
//   3. Decode the Sanity source URL from the Next.js optimizer entry and assert
//      the requested width meets the 2x threshold for each placement.

// Helpers ─────────────────────────────────────────────────────────────────────

function parseMaxWidthFromSrcset(srcset) {
  if (!srcset) return 0;
  const widths = srcset
    .split(',')
    .map(entry => parseInt(entry.trim().split(/\s+/).pop()))
    .filter(w => !isNaN(w));
  return Math.max(0, ...widths);
}

function decodeSanityUrlFromSrcset(srcset) {
  if (!srcset) return '';
  const firstEntry = srcset.split(',')[0].trim().split(/\s+/)[0];
  try {
    const qs = firstEntry.includes('?') ? firstEntry.split('?')[1] : '';
    const params = new URLSearchParams(qs);
    return decodeURIComponent(params.get('url') || '');
  } catch {
    return '';
  }
}

// ─────────────────────────────────────────────────────────────────────────────

test.describe('SC47 - Blog Retina Images (FOX2-237)', () => {

  // ── /blog listing page — card images ───────────────────────────────────────

  test('SC47-TC01 - Blog card images load without errors on /blog', async ({ page }) => {
    await page.goto('/blog');
    await page.waitForLoadState('load');

    const brokenSrcs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('article img')).filter(
        img => img.complete && img.naturalWidth === 0 && img.src && !img.src.startsWith('data:')
      ).map(img => img.src)
    );

    expect(brokenSrcs, `Broken blog card images: ${brokenSrcs.join(', ')}`).toHaveLength(0);
  });

  test('SC47-TC02 - Blog card images have a responsive srcset', async ({ page }) => {
    await page.goto('/blog');
    await page.waitForLoadState('load');

    const firstCardSrcset = await page.locator('article img').first().getAttribute('srcset');
    expect(firstCardSrcset, 'First blog card image has no srcset').toBeTruthy();

    const entryCount = firstCardSrcset.split(',').length;
    expect(entryCount, 'srcset should have multiple width descriptors').toBeGreaterThanOrEqual(2);
  });

  test('SC47-TC03 - Blog card images request a 2x (≥1600px) source from Sanity', async ({ page }) => {
    // Before fix: Sanity URL had w=800 → 2x srcset entry served 800px content.
    // After fix:  Sanity URL has w=1600 → 2x srcset entry serves 1600px content.
    await page.goto('/blog');
    await page.waitForLoadState('load');

    const srcset = await page.locator('article img').first().getAttribute('srcset');
    const sanityUrl = decodeSanityUrlFromSrcset(srcset);

    expect(
      sanityUrl,
      'Could not decode Sanity URL from srcset — Next.js optimizer URL format may have changed'
    ).toContain('cdn.sanity.io');

    // The w= param in the Sanity URL must be ≥1600 to deliver a sharp 2x image
    const match = sanityUrl.match(/[?&]w=(\d+)/);
    const sanityWidth = match ? parseInt(match[1]) : 0;
    expect(
      sanityWidth,
      `Sanity source width for /blog card is ${sanityWidth}px — expected ≥1600px for 2x Retina`
    ).toBeGreaterThanOrEqual(1600);
  });

  test('SC47-TC04 - Blog card images use quality=60 in the Next.js optimizer', async ({ page }) => {
    // Single lossy compression step: Sanity is fetched at q=100; Next.js re-encodes at q=60.
    await page.goto('/blog');
    await page.waitForLoadState('load');

    const srcset = await page.locator('article img').first().getAttribute('srcset');
    expect(srcset).toBeTruthy();

    // Every srcset entry should use q=60
    const entries = srcset.split(',').map(e => e.trim().split(/\s+/)[0]);
    for (const url of entries) {
      const qs = url.includes('?') ? url.split('?')[1] : '';
      const q = new URLSearchParams(qs).get('q');
      if (q !== null) {
        expect(
          parseInt(q),
          `Expected q=60 in srcset entry but found q=${q}: ${url}`
        ).toBe(60);
      }
    }
  });

  test('SC47-TC05 - Blog card images display sizes attribute is set for responsive loading', async ({ page }) => {
    await page.goto('/blog');
    await page.waitForLoadState('load');

    const sizes = await page.locator('article img').first().getAttribute('sizes');
    expect(sizes, 'Blog card image is missing sizes attribute').toBeTruthy();
    // Should reference at least one viewport breakpoint
    expect(sizes).toMatch(/min-width/);
  });

  // ── Article hero image ──────────────────────────────────────────────────────

  test('SC47-TC06 - Article hero image loads without errors', async ({ page }) => {
    await page.goto('/blog/still-aiming-for-indispensable');
    await page.waitForLoadState('load');

    const heroImg = page.locator('main img').first();
    await expect(heroImg).toBeVisible();

    const loaded = await heroImg.evaluate(
      img => img.complete && img.naturalWidth > 0
    );
    expect(loaded, 'Article hero image failed to load').toBe(true);
  });

  test('SC47-TC07 - Article hero image requests a 2x (≥1920px) source from Sanity', async ({ browser }) => {
    // Use deviceScaleFactor:2 so the browser picks the 2x srcset entry.
    // On a 1x 1440px viewport the browser selects ~1600px; at 2x it needs ~2880px
    // so it picks the 1920px entry — which is the highest available for the hero.
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const p = await context.newPage();

    await p.goto('/blog/still-aiming-for-indispensable');
    await p.waitForLoadState('load');

    const heroImg = p.locator('main img').first();
    await expect(heroImg).toBeVisible();

    // currentSrc is what the browser actually chose from the srcset at 2x DPR
    const currentSrc = await heroImg.evaluate(img => img.currentSrc);
    expect(currentSrc, 'Hero image currentSrc is empty').toBeTruthy();

    const qs = currentSrc.includes('?') ? currentSrc.split('?')[1] : '';
    const sanityUrl = decodeURIComponent(new URLSearchParams(qs).get('url') || '');
    expect(sanityUrl, 'Could not decode Sanity URL from currentSrc').toContain('cdn.sanity.io');

    const match = sanityUrl.match(/[?&]w=(\d+)/);
    const sanityWidth = match ? parseInt(match[1]) : 0;
    expect(
      sanityWidth,
      `Sanity source width for article hero is ${sanityWidth}px — expected ≥1920px for 2x Retina`
    ).toBeGreaterThanOrEqual(1920);

    await context.close();
  });

  test('SC47-TC08 - Article hero image has a responsive srcset', async ({ page }) => {
    await page.goto('/blog/still-aiming-for-indispensable');
    await page.waitForLoadState('load');

    const srcset = await page.locator('main img').first().getAttribute('srcset');
    expect(srcset).toBeTruthy();
    expect(srcset.split(',').length).toBeGreaterThanOrEqual(2);
  });

  // ── Homepage "Inside the Box" blog cards ───────────────────────────────────

  test('SC47-TC09 - Homepage blog card images load without errors', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');

    // "Inside the Box" section links to blog articles; each card has an img
    const blogSectionImgs = page.locator('a[href^="/blog/"] img');
    const count = await blogSectionImgs.count();
    expect(count, 'No blog card images found on homepage').toBeGreaterThan(0);

    const brokenSrcs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href^="/blog/"] img')).filter(
        img => img.complete && img.naturalWidth === 0 && img.src && !img.src.startsWith('data:')
      ).map(img => img.src)
    );
    expect(brokenSrcs, `Broken homepage blog card images: ${brokenSrcs.join(', ')}`).toHaveLength(0);
  });

  test('SC47-TC10 - Homepage blog card images request a 2x (≥1590px) source from Sanity', async ({ page }) => {
    // Fix: source requested at 1590×1060px (display: 795×530px) for Retina.
    await page.goto('/');
    await page.waitForLoadState('load');

    const blogImg = page.locator('a[href^="/blog/"] img').first();
    await expect(blogImg).toBeVisible();

    const srcset = await blogImg.getAttribute('srcset');
    expect(srcset, 'Homepage blog card image has no srcset').toBeTruthy();

    const sanityUrl = decodeSanityUrlFromSrcset(srcset);
    expect(sanityUrl).toContain('cdn.sanity.io');

    const match = sanityUrl.match(/[?&]w=(\d+)/);
    const sanityWidth = match ? parseInt(match[1]) : 0;
    expect(
      sanityWidth,
      `Sanity source width for homepage blog card is ${sanityWidth}px — expected ≥1590px`
    ).toBeGreaterThanOrEqual(1590);
  });

  test('SC47-TC11 - Homepage blog card images have a responsive srcset', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');

    const srcset = await page.locator('a[href^="/blog/"] img').first().getAttribute('srcset');
    expect(srcset, 'Homepage blog card image has no srcset').toBeTruthy();
    expect(srcset.split(',').length).toBeGreaterThanOrEqual(2);
  });

});
