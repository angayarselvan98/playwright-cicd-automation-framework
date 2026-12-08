// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Product cards show name, price and rating', async ({ page }) => {
    // 1. Search 'apple' and inspect the first several cards
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/)).toBeVisible();

    const cards = page.locator('a[href*="/p/"]').filter({ hasText: /Ratings\s*&\s*/ });
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThanOrEqual(5);

    for (let i = 0; i < 5; i++) {
      const card = cards.nth(i);
      // product image
      await expect(card.getByRole('img').first()).toBeVisible();
      // price in rupee format
      await expect(card).toContainText(/₹\s?[\d,]+/);
      // rating (e.g. 4.6) and ratings/reviews counts
      await expect(card).toContainText(/[1-5]\.\d(?=[\d,]+\s+Ratings)/);
      await expect(card).toContainText(/[\d,]+\s+Ratings\s*&\s*[\d,]+\s+Reviews/);
    }

    // Discounted items show original price and % off
    const discounted = cards.filter({ hasText: /\d+% off/ }).first();
    await expect(discounted).toBeVisible();
    await expect(discounted).toContainText(/₹[\d,]+\s*₹[\d,]+\s*\d+% off/);
  });
});
