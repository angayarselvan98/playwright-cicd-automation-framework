import {test, expect} from '@playwright/test';

test('Playwright learning suite on click and type', async ({page}) => {
 await page.goto('https://www.flipkart.com/')

 await page.getByPlaceholder('Search for Products, Brands and More').first().fill('iphone 14 pro max')

 await page.waitForTimeout(5000)
})