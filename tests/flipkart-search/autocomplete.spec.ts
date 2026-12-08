// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Search suggestions/autocomplete for apple', async ({ page }) => {
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });

    // 1. Type 'apple' character by character into the search box
    await searchBox.pressSequentially('apple');
    const suggestionLinks = page.locator('a[href*="as-searchtext=apple"]');
    await expect(suggestionLinks.first()).toBeVisible();
    expect(await suggestionLinks.count()).toBeGreaterThan(1);
    await expect(suggestionLinks.first()).toContainText(/apple/i);

    // 2. Click the 'apple mobile' suggestion
    await page.getByRole('link', { name: 'apple mobile', exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=apple\+mobile/);
    await expect(page).toHaveTitle(/^Apple Mobile/i);
    await expect(page.getByText(/results for "apple mobile"/i)).toBeVisible();
    await expect(page.locator('a[href*="/p/"]').filter({ hasText: /Apple/ }).first()).toBeVisible();

    // 3. Clear the box, type 'appl' and observe
    const resultsSearchBox = page.getByRole('textbox', { name: /Search for products, brands and more/i });
    await resultsSearchBox.fill('');
    await resultsSearchBox.pressSequentially('appl');
    await expect(resultsSearchBox).toHaveValue('appl');
    const relevantSuggestion = page.getByRole('link', { name: /^apple/i }).first();
    await expect(relevantSuggestion).toBeVisible();
  });
});
