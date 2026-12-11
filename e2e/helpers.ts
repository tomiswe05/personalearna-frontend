import { expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export const SERVER_LOG = path.resolve('e2e/.artifacts/server.log');
export const API_URL = `http://localhost:${process.env.E2E_API_PORT ?? 8001}`;
const SERVER_DIR = path.resolve(process.env.SERVER_DIR ?? '../personalearn-server');
export const FIXTURES = {
  pdf: path.join(SERVER_DIR, 'postman/fixtures/sample-syllabus.pdf'),
  docx: path.join(SERVER_DIR, 'tests/fixtures/syllabus.docx'),
};
export const PASSWORD = 'Sunflower42';

export function uniqueEmail(tag: string) {
  return `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

type DevEmail = { to: string; subject: string; text: string };

/** Emails printed by the server's console email backend, oldest first. */
function devEmails(): DevEmail[] {
  const log = fs.existsSync(SERVER_LOG) ? fs.readFileSync(SERVER_LOG, 'utf8') : '';
  const re = /DEV EMAIL \(not actually sent\)\n To:\s+(\S+)\n Subject: (.*)\n=+\n([\s\S]*?)\n=+/g;
  return [...log.matchAll(re)].map((m) => ({ to: m[1], subject: m[2], text: m[3] }));
}

async function waitForEmail(to: string, pattern: RegExp, after = 0): Promise<RegExpMatchArray> {
  let found: RegExpMatchArray | null = null;
  await expect
    .poll(
      () => {
        const mine = devEmails().filter((e) => e.to === to);
        const latest = mine.slice(after).reverse().find((e) => pattern.test(e.text));
        found = latest ? latest.text.match(pattern) : null;
        return Boolean(found);
      },
      { message: `email to ${to} matching ${pattern}`, timeout: 15_000 },
    )
    .toBe(true);
  return found!;
}

export function emailCount(to: string) {
  return devEmails().filter((e) => e.to === to).length;
}

export async function latestCode(to: string, after = 0) {
  return (await waitForEmail(to, /verification code is: (\d{6})/, after))[1];
}

export async function latestResetLink(to: string, after = 0) {
  return (await waitForEmail(to, /(https?:\/\/\S*reset-password\S*)/, after))[1];
}

export async function enterCode(page: Page, code: string) {
  for (let i = 0; i < code.length; i++) {
    await page.getByLabel(`Digit ${i + 1} of ${code.length}`).fill(code[i]);
  }
  await page.getByRole('button', { name: 'Verify Email' }).click();
}

export async function signUp(page: Page, opts: { email: string; role?: 'Student' | 'Parent' | 'Teacher'; name?: string }) {
  await page.goto('/signup');
  await page.getByRole('button', { name: new RegExp(`^${opts.role ?? 'Student'}`) }).click();
  await page.getByLabel('Name').fill(opts.name ?? 'E2E Tester');
  await page.getByLabel('Email').fill(opts.email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign Up' }).click();
}

/** Signs up and verifies a fresh account; ends on that role's home page. */
export async function newVerifiedUser(page: Page, role: 'Student' | 'Parent' | 'Teacher' = 'Student', name?: string) {
  const email = uniqueEmail(role.toLowerCase());
  await signUp(page, { email, role, name });
  await expect(page).toHaveURL(/verify-email/);
  await enterCode(page, await latestCode(email));
  await expect(page).not.toHaveURL(/verify-email/);
  return email;
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log In' }).click();
}

export async function uploadCurriculum(page: Page, title: string, file = FIXTURES.pdf) {
  await page.goto('/upload');
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Description').fill(`E2E material for ${title}`);
  await page.getByRole('button', { name: 'Create Curriculum' }).click();
  await expect(page).toHaveURL(/\/curriculum\/[a-f0-9]{24}$/);
  return page.url().split('/').pop()!;
}

/** Runs the personalization form and waits for the course overview. */
export async function personalize(
  page: Page,
  opts: { style?: string; pace?: string; media?: string; notes?: string } = {},
) {
  await page.getByRole('button', { name: 'Personalize' }).first().click();
  await expect(page).toHaveURL(/personalize$/);
  // Picking an option moves to the next step on its own.
  await page.getByRole('button', { name: new RegExp(`^${opts.style ?? 'Reading'}`) }).click();
  await expect(page.getByRole('heading', { name: 'What pace works for you?' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${opts.pace ?? 'Moderate'}`) }).click();
  await expect(page.getByRole('heading', { name: 'How should we teach it?' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${opts.media ?? 'Text'}`) }).click();
  await expect(page.getByRole('heading', { name: 'Anything else?' })).toBeVisible();
  if (opts.notes) await page.getByRole('textbox').fill(opts.notes);
  await page.getByRole('button', { name: 'Build My Course' }).click();
}

export async function waitForCourse(page: Page) {
  await expect(page.getByRole('heading', { name: 'Modules' })).toBeVisible({ timeout: 45_000 });
}
