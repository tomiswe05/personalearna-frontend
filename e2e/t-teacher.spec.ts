import { test, expect } from '@playwright/test';
import { FIXTURES, newVerifiedUser, personalize, waitForCourse } from './helpers';

test('T1–T4: invite code, student joins, teacher assigns, dashboard shows progress only', async ({ browser }) => {
  test.setTimeout(180_000);
  const teacherCtx = await browser.newContext();
  const studentCtx = await browser.newContext();
  const teacher = await teacherCtx.newPage();
  const student = await studentCtx.newPage();

  // T1: the teacher's invite page shows their class code
  await newVerifiedUser(teacher, 'Teacher', 'Ms Rivera');
  await expect(teacher).toHaveURL(/\/teacher$/);
  await expect(teacher.getByRole('heading', { name: 'No students yet' })).toBeVisible();
  await teacher.getByRole('button', { name: 'Invite Students' }).first().click();
  const codeText = teacher.getByText(/^[A-Z0-9]{8}$/);
  await expect(codeText).toBeVisible();
  const code = (await codeText.textContent())!.trim();

  // T2: a student joins with the code (lower-case, with spaces, still works)
  await newVerifiedUser(student, 'Student', 'Sam Student');
  await student.getByRole('button', { name: 'Join a Class' }).click();
  await student.getByLabel('Class code').fill(` ${code.toLowerCase()} `);
  await student.getByRole('button', { name: 'Find Class' }).click();
  await expect(student.getByText("This is Ms Rivera's class.")).toBeVisible();
  await student.getByRole('button', { name: "Join Ms Rivera's class" }).click();
  await expect(student.getByRole('heading', { name: "You're in!" })).toBeVisible();

  // A wrong code is rejected clearly
  await student.goto('/join-class');
  await student.getByLabel('Class code').fill('ZZZZZZZZ');
  await student.getByRole('button', { name: 'Find Class' }).click();
  await expect(student.getByText("That code doesn't match a class.")).toBeVisible();

  // T3: the teacher uploads material and assigns it to the student
  await teacher.goto('/teacher');
  await expect(teacher.getByText('Sam Student').first()).toBeVisible();
  await teacher.getByRole('button', { name: 'Upload Material' }).first().click();
  await teacher.locator('input[type="file"]').setInputFiles(FIXTURES.pdf);
  await teacher.getByLabel('Title').fill('Cell Biology Unit');
  await teacher.getByLabel('Description').fill('Assigned reading');
  await teacher.getByRole('button', { name: 'Continue' }).click();
  await expect(teacher.getByRole('checkbox', { name: 'Sam Student' })).toBeChecked();
  await teacher.getByRole('button', { name: 'Assign & Create Curriculum' }).click();
  await expect(teacher).toHaveURL(/\/teacher$/);
  await expect(teacher.getByText('0 of 1 assigned completed')).toBeVisible();

  // The student sees it as assigned (no delete), and personalizes it with a private note
  await student.goto('/uploads');
  await expect(student.getByText('Assigned by Ms Rivera').first()).toBeVisible();
  await expect(student.getByRole('button', { name: 'Delete Cell Biology Unit' })).toHaveCount(0);
  await student.getByText('Cell Biology Unit').first().click();
  await personalize(student, { style: 'Kinesthetic', notes: 'SECRET-PREFERENCE-NOTE' });
  await waitForCourse(student);
  await student.getByRole('button', { name: 'Start Learning' }).click();
  await student.getByRole('button', { name: 'Mark complete' }).click();
  await expect(student.getByText('Lesson complete')).toBeVisible();

  // T4: the teacher sees progress, never the student's preferences
  await teacher.goto('/teacher');
  await teacher.getByRole('button', { name: /Sam Student/ }).first().click();
  await expect(teacher.getByRole('heading', { name: 'Sam Student' })).toBeVisible();
  await expect(teacher.getByText('Cell Biology Unit', { exact: true })).toBeVisible();
  await expect(teacher.getByText('In progress')).toBeVisible();
  const body = await teacher.locator('body').innerText();
  for (const secret of ['SECRET-PREFERENCE-NOTE', 'Kinesthetic', 'Moderate']) {
    expect(body).not.toContain(secret);
  }

  await teacherCtx.close();
  await studentCtx.close();
});
