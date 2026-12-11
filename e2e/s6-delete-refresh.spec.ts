import { test, expect } from '@playwright/test';
import { newVerifiedUser, personalize, uploadCurriculum, waitForCourse } from './helpers';

test('S6: refreshing detail pages keeps data; deleting an upload removes it', async ({ page }) => {
  await newVerifiedUser(page);
  const id = await uploadCurriculum(page, 'E2E refresh course');

  // Refresh the detail page (no navigation state)
  await page.reload();
  await expect(page.getByText('E2E refresh course').first()).toBeVisible();

  // Personalize, then refresh the overview and a lesson page
  await personalize(page);
  await waitForCourse(page);
  await page.reload();
  await waitForCourse(page);
  await page.goto(`/curriculum/${id}/lesson/1/1`);
  await page.reload();
  await expect(page.getByRole('button', { name: /Take the Quiz|Mark complete/ }).first()).toBeVisible();

  // Delete from Uploads (confirm dialog mentions the course)
  await page.goto('/uploads');
  page.once('dialog', (dialog) => {
    expect(dialog.message()).toContain('personalized course');
    void dialog.accept();
  });
  await page.getByRole('button', { name: 'Delete E2E refresh course' }).first().click();
  await expect(page.getByText('E2E refresh course')).toHaveCount(0);
  await page.goto(`/curriculum/${id}`);
  await expect(page.getByText(/couldn't find|not found/i).first()).toBeVisible();
});
