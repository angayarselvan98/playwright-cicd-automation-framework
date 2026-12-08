// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Filter results by Brand Apple', async ({ page }) => {
    const headingLocator = page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/);
    const totalOf = async () => {
      const text = (await headingLocator.textContent()) ?? '';
      return Number(text.match(/of ([\d,]+) results/)![1].replace(/,/g, ''));
    };

    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    await expect(headingLocator).toBeVisible();
    const originalTotal = await totalOf();

    // 1. Search 'apple', in the left filters select Brand > Apple checkbox
    const appleFilter = page.getByTitle('Apple', { exact: true });
    await appleFilter.click();
    await expect(page).toHaveURL(/facets\.brand%255B%255D%3DApple/);
    await expect(page.getByText('Clear all').first()).toBeVisible();
    await expect(headingLocator).toBeVisible();
    expect(await totalOf()).toBeLessThanOrEqual(originalTotal);
    const productCards = page.locator('a[href*="/p/"]').filter({ hasText: /Ratings\s*&\s*/ });
    await expect(productCards.first()).toContainText(/Apple/);
    const cardCount = await productCards.count();
    for (let i = 0; i < Math.min(cardCount, 10); i++) {
      await expect(productCards.nth(i)).toContainText(/Apple/);
    }

    // 2. Uncheck the filter
    await appleFilter.click();
    await expect(page).not.toHaveURL(/facets\.brand/);
    await expect(headingLocator).toBeVisible();
    expect(await totalOf()).toBeGreaterThan(0);
  });
});
