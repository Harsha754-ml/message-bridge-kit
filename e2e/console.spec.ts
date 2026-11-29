import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'test-results', 'screenshots');

test.describe('MessageBridge Kit Console UI', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('renders overview, inbox, connections, api-keys, webhooks, and settings without horizontal overflow', async ({
    page,
  }, testInfo) => {
    const project = testInfo.project.name;

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${project}-overview.png`), fullPage: true });

    await page.goto('/inbox');
    await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${project}-inbox.png`), fullPage: true });

    await page.goto('/connections');
    await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${project}-connections.png`), fullPage: true });

    await page.goto('/api-keys');
    await expect(page.getByRole('heading', { name: 'API Keys' })).toBeVisible();

    await page.goto('/webhooks');
    await expect(page.getByRole('heading', { name: 'Webhooks' })).toBeVisible();

    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
