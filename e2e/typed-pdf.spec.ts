import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { loadExtension } from './extension';

const PDF_SOURCE = resolve('bench/pdf/paper.pdf');

test.describe('typed page local PDF handoff', () => {
  test('switches to PDF mode and opens a picked file in the reader', async () => {
    test.setTimeout(120_000);
    const extension = await loadExtension('en-US');
    try {
      const page = await extension.context.newPage();
      await page.goto(`chrome-extension://${extension.extensionId}/typed.html`);

      const textMode = page.getByRole('radio', { name: 'Text', exact: true });
      const pdfMode = page.getByRole('radio', { name: 'PDF', exact: true });
      await expect(textMode).toBeChecked();
      await expect(page.locator('textarea')).toBeVisible();

      await pdfMode.check();
      await expect(pdfMode).toBeChecked();
      await expect(page.locator('textarea')).toBeHidden();
      await expect(page.getByRole('heading', { name: 'Translate a PDF' })).toBeVisible();

      const readerPromise = extension.context.waitForEvent('page');
      await page.locator('#typed-pdf-file').setInputFiles(PDF_SOURCE);
      const reader = await readerPromise;
      await reader.waitForURL(/\/reader\.html\?id=/u, { timeout: 15_000 });
      const id = new URL(reader.url()).searchParams.get('id') ?? '';
      expect(id).toMatch(/^[0-9a-f-]{36}$/iu);

      await expect(page.locator('[data-sakutto="typed-pdf-opened"]')).toBeVisible();
      await reader.close();
    } finally {
      await extension.close();
    }
  });

  test('labels the modes in Japanese with half-width PDF', async () => {
    const extension = await loadExtension('ja');
    try {
      const page = await extension.context.newPage();
      await page.goto(`chrome-extension://${extension.extensionId}/typed.html`);
      await expect(page.getByRole('radio', { name: 'テキスト', exact: true })).toBeChecked();
      await page.getByRole('radio', { name: 'PDF', exact: true }).check();
      await expect(page.getByRole('heading', { name: 'PDFを翻訳' })).toBeVisible();
      await expect(
        page.getByText('ここにPDFをドロップするか、ファイルを選んでください。'),
      ).toBeVisible();
    } finally {
      await extension.close();
    }
  });

  test('rejects a non-PDF and a damaged PDF without opening the reader', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sakutto-typed-pdf-'));
    const notPdf = join(directory, 'notes.txt');
    const damaged = join(directory, 'damaged.pdf');
    await writeFile(notPdf, 'This is not a PDF.');
    await writeFile(damaged, '<html>not a PDF body</html>');
    const extension = await loadExtension('en-US');
    try {
      const page = await extension.context.newPage();
      await page.goto(`chrome-extension://${extension.extensionId}/typed.html`);
      await page.getByRole('radio', { name: 'PDF', exact: true }).check();

      await page.locator('#typed-pdf-file').setInputFiles(notPdf);
      await expect(page.locator('[data-sakutto="typed-pdf-error"]')).toHaveText(
        'This file is not a PDF. Choose a PDF file.',
      );

      await page.locator('#typed-pdf-file').setInputFiles(damaged);
      await expect(page.locator('[data-sakutto="typed-pdf-error"]')).toHaveText(
        'The document could not be opened. It may be damaged, or protected by a password.',
      );
      expect(
        extension.context.pages().filter((item) => item.url().includes('/reader.html')),
      ).toHaveLength(0);
    } finally {
      await extension.close();
      await rm(directory, { recursive: true, force: true });
    }
  });
});
