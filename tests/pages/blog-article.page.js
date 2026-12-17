const BasePage = require('./base.page');

class BlogArticlePage extends BasePage {
  constructor(page) {
    super(page);

    // Page header
    this.heading = page.getByRole('heading', { level: 1 });

    // Hero image — first img inside the main article area
    this.heroImage = page.locator('main img').first();

    // Table block — rendered by <Table> component (FOX2-236)
    // Wrapper: <div role="region" aria-label="Table" tabIndex={0}>  (overflow-x: auto)
    this.tableRegion = page.locator('[role="region"][aria-label="Table"]').first();
    this.tableElement = page.locator('[role="region"][aria-label="Table"] table').first();
    this.tableHeaderCells = page.locator('[role="region"][aria-label="Table"]').first().locator('th[scope="col"]');
    this.tableDataCells = page.locator('[role="region"][aria-label="Table"]').first().locator('td');
  }

  async open(slug) {
    await this.navigate(`/blog/${slug}`);
    await this.waitForPageLoad();
  }

  // Parse the largest width descriptor (e.g. 1920) from a srcset string
  parseMaxWidthFromSrcset(srcset) {
    if (!srcset) return 0;
    const widths = srcset
      .split(',')
      .map(entry => parseInt(entry.trim().split(/\s+/).pop()))
      .filter(w => !isNaN(w));
    return Math.max(0, ...widths);
  }

  // Decode the Sanity source URL from the first Next.js optimizer srcset entry
  decodeSanityUrlFromSrcset(srcset) {
    if (!srcset) return '';
    const firstEntry = srcset.split(',')[0].trim().split(/\s+/)[0];
    try {
      const params = new URLSearchParams(firstEntry.split('?')[1]);
      return decodeURIComponent(params.get('url') || '');
    } catch {
      return '';
    }
  }
}

module.exports = BlogArticlePage;
