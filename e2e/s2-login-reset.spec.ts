import { test, expect } from '@playwright/test';
import { PASSWORD, emailCount, latestCode, latestResetLink, logIn, newVerifiedUser, signUp, uniqueEmail } from './helpers';

test('S2: login, unverified login, password reset', async ({ page }) => {
  const email = await newVerifiedUser(page);

  // 1. Log out and back in
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await logIn(page, email);
  await expect(page).toHaveURL(/\/uploads$/);
  await page.getByRole('button', { name: 'Log out' }).click();

  // 2. Wrong password → generic message
  await logIn(page, email, 'NotMyPass9');
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();

  // 3. Unverified account → sent to Verify Email with a fresh code
  const unverified = uniqueEmail('s2-unverified');
  await signUp(page, { email: unverified });
  await expect(page).toHaveURL(/verify-email/);
  await latestCode(unverified);
  await logIn(page, unverified);
  await expect(page).toHaveURL(/verify-email/);
  await expect(page.getByText('Please verify your email first')).toBeVisible();

  // 4. Forgot password: same message for a real and an unknown account
  const unknown = uniqueEmail('s2-nobody');
  for (const target of [email, unknown]) {
    await page.goto('/login');
    await page.getByLabel('Email').fill(target);
    await page.getByRole('button', { name: 'Forgot password?' }).click();
    await expect(page.getByText(`If an account exists for ${target}, we've sent a password reset link.`)).toBeVisible();
  }
  const link = await latestResetLink(email);
  expect(emailCount(unknown)).toBe(0);

  // 5. Reset, then log in with the new password; the old one fails
  const newPassword = 'Moonlight77';
  await page.goto(link);
  await page.getByLabel('New password', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirm new password').fill(newPassword);
  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await logIn(page, email, PASSWORD);
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
  await logIn(page, email, newPassword);
  await expect(page).toHaveURL(/\/uploads$/);
  await page.getByRole('button', { name: 'Log out' }).click();

  // 6. Same link again → rejected
  await page.goto(link);
  await page.getByLabel('New password', { exact: true }).fill('Another99x');
  await page.getByLabel('Confirm new password').fill('Another99x');
  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expect(page.getByText('This reset link is invalid or has expired')).toBeVisible();
});
