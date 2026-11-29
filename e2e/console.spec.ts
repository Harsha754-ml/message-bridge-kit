import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs', 'assets');

test.describe('MessageBridge Kit Console UI & Demo Mode', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('navigates demo mode flows and captures responsive screenshots without overflow', async ({
    page,
  }, testInfo) => {
    const project = testInfo.project.name;

    // 1. Overview in Demo Mode
    await page.goto('/?demo=1');
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await expect(page.getByText('DEMO DATA — no real provider connected')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `console-${project}-overview.png`) });

    // 2. Inbox in Demo Mode + local-only reply flow
    await page.goto('/inbox?demo=1');
    await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible();
    await page.getByText('Aria Vance').first().click();
    await expect(
      page.locator('section').getByText('Can we verify HMAC-SHA256 webhook signatures in FastAPI?'),
    ).toBeVisible();
    if (project === 'desktop') {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'console-desktop-inbox.png') });
    }

    // Send a local demo reply and reset demo data
    const composer = page.getByPlaceholder('Send a local demo reply (in-memory only)...');
    await composer.fill('Verified in FastAPI with hmac.compare_digest!');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(
      page.locator('section').getByText('Verified in FastAPI with hmac.compare_digest!'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Reset Demo Data' }).click();

    // 3. Connections & Webhooks
    await page.goto('/connections?demo=1');
    await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible();
    if (project === 'desktop') {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'console-desktop-connections.png') });
    }

    await page.goto('/webhooks?demo=1');
    await expect(page.getByRole('heading', { name: 'Webhooks' })).toBeVisible();
    if (project === 'desktop') {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'console-desktop-webhooks.png') });
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
