// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Open a product from search results', async ({ page }) => {
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/)).toBeVisible();
    const searchUrl = page.url();

    // 1. Search 'apple' and click the first product card (may open in a new tab)
    const firstCard = page.locator('a[href*="/p/"]').filter({ hasText: /Ratings\s*&\s*/ }).first();
    await expect(firstCard).toBeVisible();
    const cardName = (await firstCard.getByRole('img').first().getAttribute('alt')) ?? '';
    expect(cardName).toMatch(/Apple/);
    const baseName = cardName.split('(')[0].trim();

    const popupPromise = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
    await firstCard.click();
    const popup = await popupPromise;
    const productPage = popup ?? page;

    await expect(productPage).toHaveURL(/\/p\/[^?]+/);
    await expect(productPage).toHaveTitle(new RegExp(baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    await expect(productPage.getByRole('heading', { level: 1 })).toContainText(baseName);
    await expect(productPage.getByText(/₹[\d,]+/).first()).toBeVisible();
    await expect(productPage.getByRole('link', { name: /^\d\.\d \| [\d,]+/ })).toBeVisible();
    await expect(productPage.getByText(/Buy now|Add to cart/i).first()).toBeVisible();

    // 2. Navigate back (or close the tab)
    if (popup) {
      await popup.close();
    } else {
      await page.goBack();
    }
    await expect(page).toHaveURL(/\/search\?q=apple/);
    expect(page.url()).toContain('q=apple');
    expect(searchUrl).toContain('q=apple');
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/)).toBeVisible();
  });
});
