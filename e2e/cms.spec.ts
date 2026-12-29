import { test, expect } from '@playwright/test';

test.describe('CITC Foundation Public & Admin E2E', () => {
  test('public home page renders without horizontal overflow at 360px mobile and 1280px desktop', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('http://localhost:5173/');
    await expect(page.getByRole('heading', { name: 'CITC Foundation' })).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();

    const sectionSpacing = await page.evaluate(() => {
      const sec = document.querySelector('main section');
      const container = document.querySelector('main section > div');
      if (!sec || !container) return null;
      const s = getComputedStyle(sec);
      const c = getComputedStyle(container);
      return {
        paddingTop: parseFloat(s.paddingTop),
        paddingBottom: parseFloat(s.paddingBottom),
        paddingLeft: parseFloat(c.paddingLeft),
        paddingRight: parseFloat(c.paddingRight),
      };
    });
    expect(sectionSpacing).not.toBeNull();
    expect(sectionSpacing!.paddingTop).toBeGreaterThanOrEqual(40);
    expect(sectionSpacing!.paddingBottom).toBeGreaterThanOrEqual(40);
    expect(sectionSpacing!.paddingLeft).toBeGreaterThanOrEqual(16);
    expect(sectionSpacing!.paddingRight).toBeGreaterThanOrEqual(16);
  });

  test('admin login -> create page -> publish -> view live', async ({ page }) => {
    const slug = `e2e-page-${Date.now()}`;
    await page.goto('http://localhost:5174/admin/login');
    await page.getByLabel('Email address').fill('admin@citcfoundation.com');
    await page.getByLabel('Password').fill('CitcAdminDev@2026!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('link', { name: 'Pages' }).click();
    await page.getByPlaceholder('Page title (e.g. About Us)').fill('E2E Test Page');
    await page.getByPlaceholder('URL slug (e.g. about or programs/education)').fill(slug);
    await page.getByRole('button', { name: 'Create Page' }).click();

    const editLink = page.locator('tr', { hasText: `/${slug}` }).getByRole('link', { name: 'Edit' });
    await expect(editLink).toBeVisible();
    await editLink.click();

    await page.getByLabel('Add block').selectOption('rich_text');
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('Published live!')).toBeVisible();

    await page.goto(`http://localhost:5173/${slug}`);
    await expect(page.getByText('[Placeholder: Write your content here]')).toBeVisible();
  });

  test('public gallery page renders and filters cleanly', async ({ page }) => {
    await page.goto('http://localhost:5173/gallery');
    await expect(page.getByRole('heading', { name: 'Photo Gallery' })).toBeVisible();
    await expect(page.getByLabel('Filter by year')).toBeVisible();
  });
});
