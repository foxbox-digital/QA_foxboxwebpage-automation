const { expect } = require('@playwright/test');
const { test } = require('../fixtures/fixtures');

// FOX2-236: Add Table block to the Sanity blog editor
// Tests verify the rendered table on the first post using the block:
// "Estimate the Decisions, Not the Code" — /blog/estimate-the-decisions-not-the-code
//
// Rendering: <Table> component wraps a <table> inside a focusable scroll region
// (<div role="region" aria-label="Table" tabIndex={0}>) with overflow-x: auto.
// Header cells use <th scope="col">; body cells use <td>.

test.describe('SC46 - Blog Table Block (FOX2-236)', () => {

  test('SC46-TC01 - Blog post page loads and h1 is visible', async ({ blogTablePostPage }) => {
    await expect(blogTablePostPage.heading).toBeVisible();
    const title = await blogTablePostPage.heading.textContent();
    expect(title.trim().length).toBeGreaterThan(0);
  });

  test('SC46-TC02 - Table region wrapper is present and visible', async ({ blogTablePostPage }) => {
    // The <Table> component renders a focusable scroll container with
    // role="region" and aria-label="Table" to satisfy keyboard-scroll a11y.
    await blogTablePostPage.scrollToElement(blogTablePostPage.tableRegion);
    await expect(blogTablePostPage.tableRegion).toBeVisible();
  });

  test('SC46-TC03 - <table> element is rendered inside the region', async ({ blogTablePostPage }) => {
    await expect(blogTablePostPage.tableElement).toBeVisible();
  });

  test('SC46-TC04 - Header row renders <th scope="col"> cells', async ({ blogTablePostPage }) => {
    // hasHeaderRow defaults to true; header cells have scope="col" for screen readers.
    const count = await blogTablePostPage.tableHeaderCells.count();
    expect(count).toBeGreaterThan(0);
    await expect(blogTablePostPage.tableHeaderCells.first()).toBeVisible();
  });

  test('SC46-TC05 - Table contains data cells (<td>)', async ({ blogTablePostPage }) => {
    const count = await blogTablePostPage.tableDataCells.count();
    expect(count).toBeGreaterThan(0);
  });

  test('SC46-TC06 - Scroll container has overflow-x: auto for mobile safety', async ({ blogTablePostPage }) => {
    // The wrapper div must allow horizontal scrolling on narrow viewports so
    // wide tables don't overflow the page and cause layout breakage.
    await blogTablePostPage.scrollToElement(blogTablePostPage.tableRegion);
    await expect(blogTablePostPage.tableRegion).toHaveCSS('overflow-x', 'auto');
  });

  test('SC46-TC07 - Table region is keyboard-focusable (tabIndex present)', async ({ blogTablePostPage }) => {
    // tabIndex={0} lets keyboard users scroll the region if the table is wide.
    const tabIndex = await blogTablePostPage.tableRegion.getAttribute('tabindex');
    expect(tabIndex).toBe('0');
  });

  test('SC46-TC08 - Table is visible on a 390px mobile viewport', async ({ blogArticlePage, page }) => {
    // AC: table reads well on mobile — it must be visible (not overflow-hidden)
    // at a typical mobile width. Horizontal scroll is acceptable.
    await page.setViewportSize({ width: 390, height: 844 });
    await blogArticlePage.open('estimate-the-decisions-not-the-code');
    await blogArticlePage.scrollToElement(blogArticlePage.tableRegion);
    await expect(blogArticlePage.tableRegion).toBeVisible();
    await expect(blogArticlePage.tableElement).toBeVisible();
  });

});
