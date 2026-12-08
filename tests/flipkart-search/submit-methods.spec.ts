// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Submit search via search icon vs Enter', async ({ page }) => {
    const headingPattern = /Showing 1 – \d+ of [\d,]+ results for "apple"/;
    const closeButton = page.getByRole('button', { name: '✕' });
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });

    // 1. Type 'apple' and click the search icon button
    await page.goto('https://www.flipkart.com/');
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    await searchBox.fill('apple');
    await page.getByRole('button', { name: /Search for Products, Brands and More/i }).click();
    await expect(page).toHaveURL(/\/search\?q=apple/);
    const iconHeading = page.getByText(headingPattern);
    await expect(iconHeading).toBeVisible();
    const iconText = (await iconHeading.textContent()) ?? '';
    const iconCount = Number(iconText.match(/of ([\d,]+) results/)![1].replace(/,/g, ''));

    // 2. Return home, type 'apple' and press Enter
    await page.goto('https://www.flipkart.com/');
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    await searchBox.fill('apple');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=apple/);
    const enterHeading = page.getByText(headingPattern);
    await expect(enterHeading).toBeVisible();
    const enterText = (await enterHeading.textContent()) ?? '';
    const enterCount = Number(enterText.match(/of ([\d,]+) results/)![1].replace(/,/g, ''));

    // counts comparable (within 20%)
    expect(Math.abs(enterCount - iconCount)).toBeLessThanOrEqual(Math.max(5, iconCount * 0.2));
  });
});
