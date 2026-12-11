import { test, expect, type Page } from '@playwright/test';
import { newVerifiedUser, personalize, uploadCurriculum, waitForCourse } from './helpers';

/** Answers the current question, wrong first where possible; returns whether a wrong try happened. */
async function answerQuestion(page: Page, askTutor: boolean) {
  const options = page.getByRole('radiogroup', { name: 'Answer options' }).getByRole('radio');
  await expect(options.first()).toBeVisible();
  const count = await options.count();
  expect(count).toBe(4);
  let sawWrong = false;
  for (let i = 0; i < count; i++) {
    if (await page.getByText(/^(Correct!|You answered this correctly\.)$/).isVisible()) break;
    await options.nth(i).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    const correct = page.getByText('Correct!');
    const wrong = page.getByText('Not quite.');
    await expect(correct.or(wrong)).toBeVisible();
    if (await correct.isVisible()) break;
    if (!sawWrong && askTutor) {
      await page.getByRole('button', { name: 'Ask the tutor why' }).click();
      await expect(page.getByText('Tutor', { exact: true })).toBeVisible();
    }
    sawWrong = true;
  }
  await expect(page.getByText('Correct!')).toBeVisible();
  return sawWrong;
}

test('S5: read lesson → quiz → wrong-answer help → progress updates', async ({ page }) => {
  test.setTimeout(150_000);
  await newVerifiedUser(page);
  const id = await uploadCurriculum(page, 'E2E quiz course');
  await personalize(page);
  await waitForCourse(page);
  await expect(page.getByText('0%').first()).toBeVisible();

  // Read the first lesson
  await page.getByRole('button', { name: 'Start Learning' }).click();
  await expect(page).toHaveURL(new RegExp(`/curriculum/${id}/lesson/1/1$`));
  await page.getByRole('button', { name: /Take the Quiz|Review the Quiz/ }).click();
  await expect(page).toHaveURL(/\/quiz$/);

  // Answer every question; get help from the tutor after the first wrong try
  let askedTutor = false;
  for (;;) {
    const wrong = await answerQuestion(page, !askedTutor);
    askedTutor ||= wrong;
    const next = page.getByRole('button', { name: 'Next question' });
    if (await next.isVisible()) {
      await next.click();
      continue;
    }
    await page.getByRole('button', { name: 'See results' }).click();
    break;
  }
  expect(askedTutor, 'at least one wrong try so the tutor was used').toBe(true);
  await expect(page.getByText('Quiz results')).toBeVisible();
  await expect(page.getByLabel('Score on first try')).toContainText('%');

  // Complete the lesson; course progress goes above 0 %
  const markComplete = page.getByRole('button', { name: 'Mark lesson complete' });
  if (await markComplete.isVisible()) await markComplete.click();
  await expect(page.getByText('This lesson is complete.')).toBeVisible();

  await page.goto(`/curriculum/${id}`);
  await waitForCourse(page);
  await expect(page.getByRole('button', { name: 'Continue Learning' })).toBeVisible();
  const percent = await page.getByText(/^\d+%$/).first().textContent();
  expect(Number(percent!.replace('%', ''))).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: /\(completed\)/ }).first()).toBeAttached();
});
