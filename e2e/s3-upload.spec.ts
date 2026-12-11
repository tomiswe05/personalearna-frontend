import { test, expect } from '@playwright/test';
import { FIXTURES, newVerifiedUser, uploadCurriculum } from './helpers';

test('S3: upload curriculum (valid, Word, wrong type, too large) and view the PDF', async ({ page, request }) => {
  await newVerifiedUser(page);

  // 1. Valid PDF → detail page, then top of Uploads
  await uploadCurriculum(page, 'E2E Biology');
  await page.goto('/uploads');
  await expect(page.getByText('E2E Biology').first()).toBeVisible();

  // 2. Word document accepted
  await uploadCurriculum(page, 'E2E Word Notes', FIXTURES.docx);
  await expect(page.getByRole('button', { name: 'Download document' })).toBeVisible();

  // 3. Wrong type → clear message, nothing added
  await page.goto('/upload');
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByText('Only PDF and Word (.docx, .doc) files are supported.')).toBeVisible();

  // 4. Over 25 MB → "too large"
  await input.setInputFiles({ name: 'huge.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(26 * 1_000_000, 0x20) });
  await expect(page.getByText('File is too large')).toBeVisible();

  // 5. View PDF opens the file in a new tab
  await page.goto('/uploads');
  await page.getByText('E2E Biology').first().click();
  // (Headless Chromium downloads PDFs instead of showing them, so watch the new tab's request.)
  const [fileRequest] = await Promise.all([
    page.context().waitForEvent('request', (r) => /\/files\//.test(r.url())),
    page.getByRole('button', { name: 'View PDF' }).click(),
  ]);
  const fileUrl = fileRequest.url();
  const ok = await request.get(fileUrl);
  expect(ok.status()).toBe(200);
  expect(ok.headers()['content-type']).toContain('application/pdf');

  // 6. The link expires (FILE_LINK_TTL_SECONDS=30 in the e2e server)
  await page.waitForTimeout(31_000);
  const expired = await request.get(fileUrl);
  expect(expired.status()).toBeGreaterThanOrEqual(400);
  expect((await expired.json()).code).toBe('LINK_EXPIRED');
});
