// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Case-insensitivity and query variants', async ({ page }) => {
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    const cards = page.locator('a[href*="/p/"]').filter({ hasText: /Ratings\s*&\s*/ });
    const headingFor = (term: string) =>
      page.getByText(new RegExp(`Showing 1 – \\d+ of [\\d,]+ results for "${term}"`, 'i'));
    const totalOf = async (term: string) => {
      const text = (await headingFor(term).first().textContent()) ?? '';
      return Number(text.match(/of ([\d,]+) results/)![1].replace(/,/g, ''));
    };

    // 1. Search 'APPLE'
    await searchBox.fill('APPLE');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=APPLE/);
    await expect(headingFor('apple').first()).toBeVisible();
    await expect(cards.first()).toContainText(/Apple/);
    const upperTotal = await totalOf('apple');

    // 'Apple'
    await searchBox.fill('Apple');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=Apple/);
    await expect(headingFor('apple').first()).toBeVisible();
    await expect(cards.first()).toContainText(/Apple/);
    const titleTotal = await totalOf('apple');

    // Results for APPLE/Apple are equivalent (comparable counts)
    expect(Math.abs(titleTotal - upperTotal)).toBeLessThanOrEqual(Math.max(5, upperTotal * 0.2));

    // 'apple iphone 15' returns iPhone 15 products first
    await searchBox.fill('apple iphone 15');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=apple(%20|\+)iphone(%20|\+)15/);
    await expect(headingFor('apple iphone 15').first()).toBeVisible();
    await expect(cards.first()).toContainText(/iPhone 15/);
    await expect(cards.nth(1)).toContainText(/iPhone 15/);
  });
});
