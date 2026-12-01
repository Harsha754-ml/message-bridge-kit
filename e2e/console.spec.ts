import { expect, test } from '@playwright/test';

test.describe('MessageBridge Kit Console UI & Demo Mode', () => {
  test('navigates demo mode flows and captures responsive screenshots without overflow', async ({
    page,
  }, testInfo) => {
    const project = testInfo.project.name;

    // 1. Overview in Demo Mode
    await page.goto('/?demo=1');
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await expect(page.getByText('DEMO DATA — no real provider connected')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`console-${project}-overview.png`) });

    // 2. Inbox in Demo Mode + local-only reply flow
    await page.goto('/inbox?demo=1');
    await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible();
    await page.getByText('Aria Vance').first().click();
    await expect(
      page.locator('section').getByText('Can we verify HMAC-SHA256 webhook signatures in FastAPI?'),
    ).toBeVisible();
    if (project === 'desktop') {
      await page.screenshot({ path: testInfo.outputPath('console-desktop-inbox.png') });
    }

    // Send a local demo reply and reset demo data
    const composer = page.getByPlaceholder('Send a local demo reply (in-memory only)...');
    await composer.fill('Verified in FastAPI with hmac.compare_digest!');
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(
      page.locator('section').getByText('Verified in FastAPI with hmac.compare_digest!'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Reset Demo Data' }).click();
    await expect(page.getByText('Demo data reset to initial state')).toBeVisible();
    await expect(page.locator('section').getByText('Verified in FastAPI with hmac.compare_digest!')).toHaveCount(0);

    // 3. Connections & Webhooks
    await page.goto('/connections?demo=1');
    await expect(page.getByRole('heading', { name: 'Connections' })).toBeVisible();
    if (project === 'desktop') {
      await page.screenshot({ path: testInfo.outputPath('console-desktop-connections.png') });
    }

    await page.goto('/webhooks?demo=1');
    await expect(page.getByRole('heading', { name: 'Webhooks' })).toBeVisible();
    if (project === 'desktop') {
      await page.screenshot({ path: testInfo.outputPath('console-desktop-webhooks.png') });
    }

    await expect(page.getByText('Demo endpoints and deliveries are read-only.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Webhook' })).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    if (project !== 'desktop') {
      await page.getByRole('button', { name: 'Open navigation' }).click();
    }
    await page.getByRole('button', { name: 'Exit Demo Mode' }).click();
    await expect(page).toHaveURL(/demo=0/);
    await expect(page.getByText('DEMO DATA — no real provider connected')).toHaveCount(0);

    if (project !== 'desktop') {
      await page.getByRole('button', { name: 'Open navigation' }).click();
    }
    await page.getByRole('button', { name: 'Try Demo Mode' }).click();
    await expect(page).toHaveURL(/demo=1/);
    await expect(page.getByText('DEMO DATA — no real provider connected')).toBeVisible();
  });
});
