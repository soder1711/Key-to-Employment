import { test, expect } from '@playwright/test';

test('demo app loads into the monthly summary', async ({ page }) => {
  await page.goto('/?demo=1');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#monthly-summary-section')).toBeVisible();
  await expect(page.locator('#monthly-summary-demo')).toBeVisible();
});

test('monthly summary supports employee and month navigation', async ({ page }) => {
  await page.goto('/?demo=1');
  await expect(page.locator('#monthly-summary-label')).not.toBeEmpty();
  await page.locator('#monthly-summary-prev').click();
  await expect(page.locator('#monthly-summary-label')).not.toBeEmpty();
});

test('quarterly report navigation opens the report view', async ({ page }) => {
  await page.goto('/?demo=1');
  await page.getByRole('button', { name: 'Quarterly report' }).click();
  await expect(page.locator('#quarterly-report-section')).toBeVisible();
  await expect(page.locator('#quarterly-report-section h2')).toContainText('Quarterly');
});

test('language controls switch the application language', async ({ page }) => {
  await page.goto('/?demo=1');
  await page.locator('#profile-menu-toggle').click();
  await page.locator('#lang-btn').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
});

test('profile menu opens and exposes the demo account', async ({ page }) => {
  await page.goto('/?demo=1');
  await page.locator('#profile-menu-toggle').click();
  await expect(page.locator('#profile-menu-panel')).toBeVisible();
  await expect(page.locator('#user')).not.toBeEmpty();
});
