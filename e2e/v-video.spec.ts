import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newVerifiedUser, personalize, uploadCurriculum, waitForCourse } from './helpers';

const PHOTO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/face.png');

/** Uploads, personalizes with Video and lands on the avatar choice page. */
async function videoCourse(page: Page, title: string, media = 'Video') {
  await uploadCurriculum(page, title);
  await personalize(page, { media });
  await expect(page).toHaveURL(/\/avatar$/);
  await expect(page.getByRole('heading', { name: 'Choose your avatar' })).toBeVisible();
}

test('V1: choose a library avatar → videos are made for every lesson', async ({ page }) => {
  await newVerifiedUser(page);
  await videoCourse(page, 'E2E video course');

  await page.getByRole('button', { name: /Pick a character/ }).click();
  await expect(page).toHaveURL(/avatar\/library$/);
  await page.getByLabel('Search avatars').fill('liam');
  await expect(page.getByRole('button', { name: 'Ava' })).toHaveCount(0);
  await page.getByLabel('Search avatars').fill('');
  await page.getByRole('button', { name: 'Ava' }).click();
  await expect(page.getByText('Ava selected')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page).toHaveURL(/\/curriculum\/[a-f0-9]{24}$/);
  await waitForCourse(page);
  const banner = page.getByTestId('video-banner');
  await expect(banner).toContainText('Your videos are ready', { timeout: 45_000 });
  await expect(banner).toContainText('Taught by Ava');
});

test('V2: a photo avatar needs consent, then teaches the course', async ({ page }) => {
  await newVerifiedUser(page);
  await videoCourse(page, 'E2E photo avatar course', 'Mixed');

  await page.getByRole('button', { name: /Upload a photo/ }).click();
  await expect(page).toHaveURL(/avatar\/upload$/);
  await page.getByTestId('avatar-photo').setInputFiles(PHOTO);
  await expect(page.getByAltText('Your chosen photo')).toBeVisible();
  await page.getByLabel('Name').fill('Grandma Ada');
  await page.getByLabel('Voice').selectOption({ label: 'Calm (male) (English)' });

  // Without consent nothing is uploaded.
  await page.getByRole('button', { name: 'Use this photo' }).click();
  await expect(page.getByRole('alert')).toContainText('confirm you have permission');
  await expect(page).toHaveURL(/avatar\/upload$/);

  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Use this photo' }).click();
  await expect(page).toHaveURL(/\/curriculum\/[a-f0-9]{24}$/);
  await waitForCourse(page);
  await expect(page.getByTestId('video-banner')).toContainText('Taught by Grandma Ada', { timeout: 30_000 });

  // It's listed under "Your avatars" and can be deleted.
  const curriculumId = page.url().split('/').pop();
  await page.goto(`/curriculum/${curriculumId}/avatar/library`);
  await expect(page.getByRole('heading', { name: 'Your avatars' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Grandma Ada', exact: true })).toHaveAttribute('aria-pressed', 'true');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete Grandma Ada' }).click();
  await expect(page.getByRole('heading', { name: 'Your avatars' })).toHaveCount(0);
});

test('V3: a lesson video plays; a failed video shows why and can be retried', async ({ page }) => {
  await newVerifiedUser(page);
  await videoCourse(page, 'E2E playback course');
  await page.getByRole('button', { name: /Pick a character/ }).click();
  await page.getByRole('button', { name: 'Kofi' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await waitForCourse(page);
  await expect(page.getByTestId('video-banner')).toContainText('Your videos are ready', { timeout: 45_000 });

  await page.getByRole('button', { name: 'Start Learning' }).click();
  await expect(page).toHaveURL(/lesson\/1\/1$/);
  const video = page.getByTestId('lesson-video').locator('video');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('src', /\/static\/fake-lesson-video\.webm$/);
  // The clip really loads from the server.
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 15_000 }).toBeGreaterThan(0);
  // The lesson text is still there under the video.
  await expect(page.getByRole('button', { name: /Take the Quiz|Mark complete/ }).first()).toBeVisible();

  // A course whose videos fail (fake provider: "#failvideo" in the title).
  await videoCourse(page, 'E2E #failvideo course');
  await page.getByRole('button', { name: /Pick a character/ }).click();
  await page.getByRole('button', { name: 'Zoe' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await waitForCourse(page);
  const banner = page.getByTestId('video-banner');
  await expect(banner).toContainText("couldn't be made", { timeout: 45_000 });
  await expect(banner.getByRole('button', { name: 'Try again' })).toBeVisible();

  await page.getByRole('button', { name: 'Start Learning' }).click();
  const panel = page.getByTestId('lesson-video');
  await expect(panel).toContainText("This video couldn't be made");
  await panel.getByRole('button', { name: 'Try again' }).click();
  // Retrying queues it again; with the same title it fails again.
  await expect(panel).toContainText(/being made|couldn't be made/);
});
