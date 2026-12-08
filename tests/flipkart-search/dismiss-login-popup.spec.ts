// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Dismiss login popup on first load', async ({ page }) => {
    // 1. Open the home page in a fresh context
    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    const phoneField = page.getByRole('textbox', { name: 'Phone Number' });
    const popupShown = await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
    if (popupShown) {
      await expect(phoneField).toBeVisible();
      await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();

      // 2. Click the '✕' close button
      await closeButton.click();
      await expect(closeButton).toBeHidden();
      await expect(phoneField).toBeHidden();
    }

    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    await expect(searchBox).toBeVisible();
    await searchBox.click();

    // 3. Press Escape/click outside if modal re-appears (optional)
    if (await closeButton.isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
    }
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=apple/);
    await expect(page.getByText(/Showing 1 – \d+ of [\d,]+ results for "apple"/)).toBeVisible();
  });
});
