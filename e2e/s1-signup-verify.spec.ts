import { test, expect } from '@playwright/test';
import { emailCount, enterCode, latestCode, signUp, uniqueEmail } from './helpers';

test('S1: student signup + email verification', async ({ page }) => {
  const email = uniqueEmail('s1');

  // 1. Sign up → Verify Email, code in the server log
  await signUp(page, { email });
  await expect(page).toHaveURL(/verify-email/);
  const firstCode = await latestCode(email);

  // 2. Wrong code → error, stays on the page
  const wrong = firstCode === '000000' ? '111111' : '000000';
  await enterCode(page, wrong);
  await expect(page.getByText('That code is invalid')).toBeVisible();
  await expect(page).toHaveURL(/verify-email/);

  // 3. Resend twice quickly → second is blocked by the cooldown
  //    (60 s normally; 5 s in the e2e server, counted from signup)
  await page.waitForTimeout(6_000);
  const before = emailCount(email);
  await page.getByRole('button', { name: 'Resend code' }).click();
  await expect(page.getByText('A new code is on its way')).toBeVisible();
  await expect(page.getByRole('button', { name: /Resend code in \d+s/ })).toBeDisabled();

  // 4. Newest code → logged in, taken to the app
  const newest = await latestCode(email, before);
  for (let i = 1; i <= 6; i++) await page.getByLabel(`Digit ${i} of 6`).fill('');
  await enterCode(page, newest);
  await expect(page).toHaveURL(/\/uploads$/);
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();

  // 5. Same email again → "already exists"
  await page.getByRole('button', { name: 'Log out' }).click();
  await signUp(page, { email });
  await expect(page.getByText('An account with this email already exists.')).toBeVisible();
});
