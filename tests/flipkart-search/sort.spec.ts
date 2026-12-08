// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect, Page } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Sort results by price low to high and high to low', async ({ page }) => {
    const cards = page.locator('a[href*="/p/"]').filter({ hasText: /Ratings\s*&\s*/ });
    const firstPrices = async (p: Page) => {
      const texts = await cards.allTextContents();
      return texts
        .slice(0, 8)
        .map((t) => Number(t.match(/₹\s?([\d,]+)/)![1].replace(/,/g, '')));
    };

    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/)).toBeVisible();
    await expect(cards.first()).toBeVisible();

    // 1. Search 'apple' and click 'Price -- Low to High'
    await page.getByText('Price -- Low to High').click();
    await expect(page).toHaveURL(/sort=price_asc/);
    await expect
      .poll(async () => {
        const prices = await firstPrices(page);
        return prices.length > 1 && prices.every((v, i) => i === 0 || prices[i - 1] <= v);
      })
      .toBe(true);

    // 2. Click 'Price -- High to Low'
    await page.getByText('Price -- High to Low').click();
    await expect(page).toHaveURL(/sort=price_desc/);
    await expect
      .poll(async () => {
        const prices = await firstPrices(page);
        return prices.length > 1 && prices.every((v, i) => i === 0 || prices[i - 1] >= v);
      })
      .toBe(true);

    // 3. Click 'Relevance'
    await page.getByText('Relevance', { exact: true }).click();
    await expect(page).toHaveURL(/sort=relevance/);
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/)).toBeVisible();
    await expect(cards.first()).toContainText(/Apple/);
  });
});
