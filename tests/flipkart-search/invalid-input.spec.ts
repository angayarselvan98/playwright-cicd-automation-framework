// spec: specs/Explore_Flipkart.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Flipkart Product Search', () => {
  test('Whitespace and special character searches', async ({ page }) => {
    const dialogs: string[] = [];
    page.on('dialog', async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });

    await page.goto('https://www.flipkart.com/');
    const closeButton = page.getByRole('button', { name: '✕' });
    if (await closeButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
      await closeButton.click();
    }
    const searchBox = page.getByRole('textbox', { name: /Search for Products, Brands and More/i });
    const homeUrl = page.url();

    // 1. Search for '   ' (spaces only)
    await searchBox.fill('   ');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(homeUrl);
    await expect(searchBox).toBeVisible();

    // 2. Search for '<script>alert(1)</script>' and '!@#$%^&*'
    await searchBox.fill('<script>alert(1)</script>');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=%3Cscript%3Ealert%281%29%3C%2Fscript%3E/);
    await expect(page).toHaveTitle(/Buy Products Online at Best Price in India/);
    await expect(searchBox).toBeVisible();

    await searchBox.fill('!@#$%^&*');
    await searchBox.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=%21%40%23%24%25%5E%26\*/);
    await expect(page).toHaveTitle(/Buy Products Online at Best Price in India/);
    await expect(searchBox).toBeVisible();
    expect(dialogs).toHaveLength(0);

    // 3. Search for a 300-character string
    const longQuery = 'a'.repeat(300);
    await searchBox.fill(longQuery);
    await searchBox.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/search\\?q=${longQuery}`));
    await expect(page).toHaveTitle(/Buy Products Online at Best Price in India/);
    await expect(searchBox).toBeVisible();
    expect(dialogs).toHaveLength(0);
  });
});
