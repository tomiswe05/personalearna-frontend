import { test, expect } from '@playwright/test';
import { newVerifiedUser, personalize, uploadCurriculum, waitForCourse } from './helpers';

test('S4: personalize with each media preference → generating → overview', async ({ page }) => {
  test.setTimeout(240_000);
  await newVerifiedUser(page);

  for (const media of ['Text', 'Audio', 'Video', 'Mixed']) {
    await uploadCurriculum(page, `E2E ${media} course`);
    await personalize(page, { media });
    if (media === 'Video' || media === 'Mixed') {
      // Video courses ask who teaches them first; the text is built meanwhile.
      await expect(page.getByRole('heading', { name: 'Choose your avatar' })).toBeVisible();
      await page.getByRole('button', { name: 'Skip for now' }).click();
      await expect(page).toHaveURL(/\/curriculum\/[a-f0-9]{24}$/);
      await waitForCourse(page);
      await expect(page.getByTestId('video-banner')).toContainText('Get video lessons');
    } else {
      await expect(page).toHaveURL(/\/curriculum\/[a-f0-9]{24}$/);
      await expect(page.getByRole('heading', { name: 'Building your course…' })).toBeVisible();
      await waitForCourse(page);
    }
    await expect(page.getByText('Course Progress')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start Learning' })).toBeVisible();
  }
});

test('S4: a failed build shows the reason and can be retried', async ({ page }) => {
  await newVerifiedUser(page);
  await uploadCurriculum(page, 'E2E failing course');
  await personalize(page, { notes: '#fail' });
  await expect(page.getByRole('heading', { name: "We couldn't build this course" })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
