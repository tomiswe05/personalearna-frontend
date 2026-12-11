import { test, expect } from '@playwright/test';
import { FIXTURES, newVerifiedUser, personalize, waitForCourse } from './helpers';

test('P1–P4: add child, upload for them, learn as them, see their progress', async ({ page }) => {
  test.setTimeout(150_000);
  await newVerifiedUser(page, 'Parent', 'Pat Parent');
  await expect(page).toHaveURL(/\/parent$/);

  // P1: add a child profile (no email or password)
  await expect(page.getByRole('heading', { name: 'No children added yet' })).toBeVisible();
  await page.getByRole('button', { name: /Add Child/ }).first().click();
  await page.getByLabel('Name').fill('Maya');
  await page.getByRole('button', { name: 'Add Child' }).click();
  await expect(page).toHaveURL(/\/parent\/children\/[a-f0-9]{24}$/);
  const childUrl = page.url();
  await expect(page.getByRole('heading', { name: 'Maya' })).toBeVisible();

  // P2: upload material for Maya
  await page.getByRole('button', { name: 'Upload Material' }).first().click();
  await page.locator('input[type="file"]').setInputFiles(FIXTURES.pdf);
  await page.getByLabel('Title').fill('Fractions for Maya');
  await page.getByLabel('Description').fill('Halves and quarters');
  await page.getByRole('button', { name: 'Create Curriculum' }).click();
  await expect(page).toHaveURL(childUrl);
  await expect(page.getByText('Fractions for Maya')).toBeVisible();
  await expect(page.getByText('Not personalized yet')).toBeVisible();

  // P3: learn as Maya
  await page.getByRole('button', { name: 'Learn as Maya' }).click();
  await expect(page).toHaveURL(/\/uploads$/);
  await expect(page.getByText('Learning as')).toBeVisible();
  await expect(page.getByRole('heading', { name: "Maya's lessons" })).toBeVisible();
  await page.getByText('Fractions for Maya').first().click();
  await personalize(page);
  await waitForCourse(page);
  await page.getByRole('button', { name: 'Start Learning' }).click();
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByText('Lesson complete')).toBeVisible();

  // Child mode survives a refresh
  await page.reload();
  await expect(page.getByText('Learning as')).toBeVisible();

  // P4: back in the parent view, Maya's progress shows
  await page.getByRole('button', { name: 'Back to parent view' }).click();
  await expect(page).toHaveURL(childUrl);
  await expect(page.getByText(/^[1-9]\d*% complete$/)).toBeVisible();
  await page.goto('/parent');
  await expect(page.getByText('0 of 1 completed')).toBeVisible();

  // The parent's own library doesn't show Maya's course as personalized
  await page.goto('/uploads');
  await expect(page.getByRole('heading', { name: 'Uploads' })).toBeVisible();
  await expect(page.getByText('Not started').first()).toBeVisible();
});
