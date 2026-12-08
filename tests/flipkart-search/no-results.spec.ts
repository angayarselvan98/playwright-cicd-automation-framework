// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('No-results / gibberish search', async ({ page }) => {
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });

    // 1. Search 'zzxqwvkj123'
    await searchBox.fill('zzxqwvkj123');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=zzxqwvkj123/);
    await expect(page).toHaveTitle(/Buy Products Online at Best Price in India/);

    // Either a no-results message or an auto-correction notice (with link to the original term)
    const noResults = page.getByText(/no results found|didn't find|did not find/i);
    const originalTermLink = page.getByRole('link', { name: 'zzxqwvkj123', exact: true });
    const resultsHeading = page.getByText(/Showing 1 – \d+ of [\d,]+ results for "/);
    await expect(noResults.or(originalTermLink).or(resultsHeading).first()).toBeVisible();

    // 2. Click 'Show results for zzxqwvkj123 instead' if present
    if (await originalTermLink.isVisible()) {
      await expect(page.getByText(/Show results for/)).toBeVisible();
      await originalTermLink.click();
      await expect(page).toHaveURL(/q=zzxqwvkj123.*augment=false/);
      await expect(page).toHaveTitle(/^Zzxqwvkj123/);
      await expect(originalTermLink).toBeHidden();
    }
  });
});
