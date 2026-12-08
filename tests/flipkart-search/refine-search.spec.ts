// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Search box retains query and allows new search from results page', async ({ page }) => {
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=apple/);

    // 1. After searching 'apple', check the search box value
    await expect(searchBox).toHaveValue('apple');

    // ...then replace it with 'apple watch' and press Enter
    await searchBox.fill('apple watch');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=apple(%20|\+)watch/);
    await expect(page).toHaveTitle(/^Apple Watch/i);
    await expect(searchBox).toHaveValue('apple watch');
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple watch"/)).toBeVisible();
    const cards = page.locator('a[href*="/p/"]').filter({ hasText: /Ratings\s*&\s*/ });
    await expect(cards.first()).toContainText(/watch/i);
  });
});
