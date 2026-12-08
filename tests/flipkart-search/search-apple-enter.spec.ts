// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Search for apple with Enter shows Apple products', async ({ page }) => {
    // 1. Navigate to https://www.flipkart.com/ and dismiss the login popup if shown
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await expect(searchBox).toBeVisible();

    // 2. Click the search box and type 'apple', then press Enter
    await searchBox.click();
    await searchBox.fill('apple');
    await searchBox.press('Enter');

    await expect(page).toHaveURL(/\/search\?q=apple/);
    await expect(page).toHaveTitle(/^Apple/);
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/)).toBeVisible();

    const productLinks = page.locator('a[href*="/p/"]').filter({ hasText: /Apple/ });
    await expect(productLinks.first()).toBeVisible();
    expect(await productLinks.count()).toBeGreaterThan(3);
  });
});
