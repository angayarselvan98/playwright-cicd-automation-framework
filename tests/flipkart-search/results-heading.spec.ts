// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Results heading, count and breadcrumb', async ({ page }) => {
    // 1. Search 'apple'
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
    const text = (await heading.textContent()) ?? '';
    const total = Number(text.match(/of ([\d,]+) results/)![1].replace(/,/g, ''));
    expect(total).toBeGreaterThan(0);

    // Breadcrumb: Home > category (e.g. Mobiles & Accessories > Mobiles)
    await expect(page.getByRole('link', { name: 'Home', exact: true })).toBeVisible();
    await expect(page.locator('a[href^="/mobiles-accessories/pr?sid=tyy&marketplace"]')).toBeVisible();
    await expect(page.locator('a[href^="/mobiles/pr?sid=tyy,4io&marketplace"]')).toBeVisible();
  });
});
