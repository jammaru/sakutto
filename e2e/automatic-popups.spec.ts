import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { loadExtension } from './extension';
import {
  FIXTURE_ORIGIN,
  injectContentScript,
  invokeOnCommandPath,
  resetExtensionStorage,
  waitForContentSession,
  waitTranslated,
} from './page';

async function selectLead(page: Page): Promise<void> {
  await page.evaluate(() => {
    const lead = document.getElementById('lead');
    if (!lead) throw new Error('missing #lead');
    const range = document.createRange();
    range.selectNodeContents(lead);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  });
}

async function storedAutomaticPopups(worker: {
  evaluate<T>(fn: () => Promise<T>): Promise<T>;
}): Promise<boolean | undefined> {
  return worker.evaluate(async () => {
    const chrome = (
      globalThis as unknown as {
        chrome: {
          storage: {
            local: { get(key: string): Promise<Record<string, unknown>> };
          };
        };
      }
    ).chrome;
    const stored = await chrome.storage.local.get('settings');
    const settings = stored.settings as { automaticPopups?: boolean } | undefined;
    return settings?.automaticPopups;
  });
}

test('replace view suppresses automatic popups by default and the setting turns them on and off', async ({
  browserName,
}, testInfo) => {
  void browserName;
  const extension = await loadExtension('en-US');
  const artifactDir = join(testInfo.outputDir, 'automatic-popups');
  await mkdir(artifactDir, { recursive: true });
  try {
    await resetExtensionStorage(extension.worker, { targetLanguage: 'en' });
    const page = await extension.context.newPage();
    await page.setViewportSize({ width: 900, height: 520 });
    await page.goto(`${FIXTURE_ORIGIN}/article.html`);
    await injectContentScript(extension.worker, page);
    await waitForContentSession(extension.worker, page);
    await invokeOnCommandPath(extension.worker, page, 'toggle');
    await waitTranslated(page);

    await page.locator('#lead').hover();
    await expect(page.locator('sakutto-tip')).toBeHidden();

    await selectLead(page);
    await page.waitForTimeout(300);
    await expect(page.locator('sakutto-select')).toBeHidden();
    await expect(page.locator('sakutto-pop')).toBeHidden();

    await page.locator('#lead').hover();
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(artifactDir, 'after-fix.png') });

    const options = await extension.context.newPage();
    await options.setViewportSize({ width: 1100, height: 760 });
    await options.goto(`chrome-extension://${extension.extensionId}/options.html#s-translate`);
    const toggle = options.locator('[data-sakutto="automatic-popups-switch"]');
    await expect(toggle).not.toBeChecked();
    await expect(options.getByText('Show automatic popups in replace view')).toBeVisible();
    await options.locator('[data-sakutto="automatic-popups"]').scrollIntoViewIfNeeded();
    await options.screenshot({ path: join(artifactDir, 'new-setting.png') });

    await toggle.check();
    await expect(toggle).toBeChecked();
    await expect.poll(() => storedAutomaticPopups(extension.worker)).toBe(true);
    await options.close();

    await page.bringToFront();
    await selectLead(page);
    await expect(page.locator('sakutto-select')).toBeVisible({ timeout: 15_000 });
    await page.mouse.move(5, 5);
    await page.locator('#lead').hover();
    await expect(page.locator('sakutto-tip')).toBeVisible();
    await page.screenshot({ path: join(artifactDir, 'unprompted-popup-before.png') });

    const optionsAgain = await extension.context.newPage();
    await optionsAgain.goto(`chrome-extension://${extension.extensionId}/options.html#s-translate`);
    const toggleAgain = optionsAgain.locator('[data-sakutto="automatic-popups-switch"]');
    await expect(toggleAgain).toBeChecked();
    await toggleAgain.uncheck();
    await expect(toggleAgain).not.toBeChecked();
    await expect.poll(() => storedAutomaticPopups(extension.worker)).toBe(false);
    await optionsAgain.close();

    await page.bringToFront();
    await expect(page.locator('sakutto-tip')).toBeHidden();
    await expect(page.locator('sakutto-select')).toBeHidden();
    await page.close();
  } finally {
    await extension.close();
  }
});
