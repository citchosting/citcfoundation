import { test, expect } from '@playwright/test';

test.describe('CITC Foundation Public & Admin E2E', () => {
  test('public home page renders new sections without horizontal overflow at 360px, 768px, and 1440px', async ({ page }) => {
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('http://localhost:5173/');
      await expect(page.locator('h1').first()).toBeVisible();

      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflow, `Expected no horizontal overflow at ${width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Home' })).toBeVisible();
    await expect(page.locator('footer').getByRole('link', { name: 'Home' })).toBeVisible();

    // Verify campaign_hero amount chip selection -> Donate navigation pre-fills amount
    const chip500 = page.getByRole('button', { name: '₹500' }).first();
    await expect(chip500).toBeVisible();
    await chip500.click();
    await page.getByRole('link', { name: 'Donate Now' }).first().click();
    await expect(page).toHaveURL(/\/donate\?amount=500/);

    // Go back to Home and verify action_tiles keyboard/click + toggle
    await page.goto('http://localhost:5173/');
    const tileToggle = page.locator('button[aria-expanded]').first();
    await expect(tileToggle).toBeVisible();
    await expect(tileToggle).toHaveAttribute('aria-expanded', 'false');
    await tileToggle.focus();
    await page.keyboard.press('Enter');
    await expect(tileToggle).toHaveAttribute('aria-expanded', 'true');

    // Verify footer newsletter input is visible
    await expect(page.getByPlaceholder('Enter your email')).toBeVisible();
  });

  test('admin login -> form block editor (zero raw JSON) -> create page -> publish -> view live', async ({ page }) => {
    const slug = `e2e-page-${Date.now()}`;
    await page.goto('http://localhost:5174/admin/login');
    await page.getByLabel('Email address').fill('admin@citcfoundation.com');
    await page.getByLabel('Password').fill('CitcAdminDev@2026!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Quick Actions' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Contact Form Submissions' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Volunteer Form Submissions' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recent Activity Logs' })).toBeVisible();

    // Verify sticky desktop sidebar can collapse and expand
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();

    await page.getByRole('link', { name: 'Pages', exact: true }).click();
    await page.getByPlaceholder('Page title (e.g. About Us)').fill('E2E Test Page');
    await page.getByPlaceholder('URL slug (e.g. about or programs/education)').fill(slug);
    await page.getByRole('button', { name: 'Create Page' }).click();

    const editLink = page.locator('tr', { hasText: `/${slug}` }).getByRole('link', { name: 'Edit' });
    await expect(editLink).toBeVisible();
    await editLink.click();

    // Verify zero raw JSON textareas in editor
    const rawJsonCount = await page.locator('textarea').filter({ hasText: /"type"\s*:/ }).count();
    expect(rawJsonCount).toBe(0);

    await page.getByRole('button', { name: '+ Add Block' }).click();
    await page.getByRole('button', { name: /Rich Text/i }).first().click();
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('Published live!')).toBeVisible();

    await page.goto(`http://localhost:5173/${slug}`);
    await expect(page.getByText('[Placeholder: Write your content here]')).toBeVisible();

    // Verify NGO Content admin page has in-page create/edit controls across tabs
    await page.goto('http://localhost:5174/admin/content');
    await expect(page.getByRole('heading', { name: 'NGO Content' })).toBeVisible();
    await page.getByRole('button', { name: '+ Add Program' }).click();
    await expect(page.getByRole('button', { name: '← Back to Programs' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
  });

  test('existing public pages (/about, /get-involved, /donate, /gallery) render cleanly', async ({ page }) => {
    await page.goto('http://localhost:5173/about');
    await expect(page.locator('main')).toBeVisible();

    await page.goto('http://localhost:5173/get-involved');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByLabel('Community photo collage')).toBeVisible();

    await page.goto('http://localhost:5173/contact');
    await expect(page.getByText('Office Address').first()).toBeVisible();

    await page.goto('http://localhost:5173/donate');
    await expect(page.locator('main')).toBeVisible();

    await page.goto('http://localhost:5173/gallery');
    await expect(page.getByRole('heading', { name: 'Photo Gallery' })).toBeVisible();
    await expect(page.getByLabel('Filter by year')).toBeVisible();
    await expect(page).toHaveTitle(/Photo Gallery/);

    await page.goto('http://localhost:5173/news-events');
    await expect(page).toHaveTitle(/News & Events/i);

    const robotsRes = await page.request.get('http://localhost:5173/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const llmsRes = await page.request.get('http://localhost:5173/llms.txt');
    expect(llmsRes.status()).toBe(200);
    const sitemapRes = await page.request.get('http://localhost:5173/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
  });
});
