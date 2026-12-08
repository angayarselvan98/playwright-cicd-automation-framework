// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Filter by price range', async ({ page }) => {
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    const heading = page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/);
    await expect(heading).toBeVisible();

    // 1. Search 'apple', set the price Min to ₹30000 and Max to ₹30000+
    await page.getByRole('combobox').first().selectOption('₹30000');
    await expect(page).toHaveURL(/facets\.price_range\.from%3D30000/);
    await expect(heading).toBeVisible();

    // All displayed prices fall within the chosen range (>= 30000, no upper limit)
    const cards = page.locator('a[href*="/p/"]').filter({ hasText: /Ratings\s*&\s*/ });
    await expect(cards.first()).toBeVisible();
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < Math.min(count, 10); i++) {
      const text = (await cards.nth(i).textContent()) ?? '';
      const price = Number(text.match(/₹\s?([\d,]+)/)![1].replace(/,/g, ''));
      expect(price).toBeGreaterThanOrEqual(30000);
    }
    await expect(heading).toContainText(/of [\d,]+ results/);
  });
});
