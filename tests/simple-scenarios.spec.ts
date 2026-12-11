import { test, expect, type Page } from '@playwright/test';

const USER_EMAIL = 'rahulshetty1@gmail.com';
const USER_PASSWORD = 'Magiclife1!';

async function login(page: Page): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(USER_EMAIL);
  await page.getByLabel('Password').fill(USER_PASSWORD);
  await page.locator('#login-btn').click();
  await expect(page).not.toHaveURL(/\/login/);
}

test.describe('EventHub simple scenarios', () => {
  test('login page presents the sign-in form', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Sign in to EventHub' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();
  });

  test('empty login values show validation messages', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page.getByText('Enter a valid email')).toBeVisible();
    await expect(page.getByText('Password must be at least 6 characters')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('successful login opens events and searches for a Tech event', async ({ page }) => {
    await login(page);

    await expect(page.getByTestId('user-email-display')).toHaveText(USER_EMAIL);

    await page.getByTestId('nav-events').click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();

    await page.getByPlaceholder('Search events, venues…').fill('Tech');
    const matchingCard = page
      .getByTestId('event-card')
      .filter({ hasText: 'World Tech Summit' });
    await expect(matchingCard).toBeVisible();
    await expect(matchingCard).toContainText('Conference');
  });
});
