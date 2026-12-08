// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Empty search submission', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (e) => pageErrors.push(e));

    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    const homeUrl = page.url();

    // 1. On the home page click the search box and press Enter with no text; also click the search icon
    await searchBox.click();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(homeUrl);
    await expect(searchBox).toBeVisible();

    await page.getByRole('button', { name: /Search for Products, Brands and More/i }).click();
    await expect(page).toHaveURL(homeUrl);
    await expect(searchBox).toBeVisible();
    await expect(searchBox).toHaveValue('');
    // Flipkart's own scripts throw "Cannot destructure property 'pageName' of 'T' as it is null"
    // as an unhandled rejection on load, independent of search; ignore that known site noise.
    const unexpectedErrors = pageErrors.filter((e) => !/pageName/.test(e.message));
    expect(unexpectedErrors).toHaveLength(0);
  });
});
