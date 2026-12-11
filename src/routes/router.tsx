import { Routes, Route, Navigate } from 'react-router';
import { GuestOnly, HomeRedirect, RequireAuth } from '../auth/guards';
import { SignUpPage } from '../pages/auth/SignUpPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { VerifyEmailPage } from '../pages/auth/VerifyEmailPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { UploadsPage } from '../pages/app/UploadsPage';
import { UploadPdfPage } from '../pages/app/UploadPdfPage';
import { CurriculumDetailPage } from '../pages/app/CurriculumDetailPage';
import { PersonalizationFormPage } from '../pages/app/PersonalizationFormPage';
import { LessonPage, ResumeLesson } from '../pages/app/LessonPage';
import { QuizPage } from '../pages/app/QuizPage';
import { AvatarChoicePage } from '../pages/app/AvatarChoicePage';
import { AvatarLibraryPage } from '../pages/app/AvatarLibraryPage';
import { AvatarUploadPage } from '../pages/app/AvatarUploadPage';
import { JoinClassPage } from '../pages/app/JoinClassPage';
import { TeacherDashboardPage } from '../pages/teacher/TeacherDashboardPage';
import { TeacherInvitePage } from '../pages/teacher/TeacherInvitePage';
import { StudentDetailPage } from '../pages/teacher/StudentDetailPage';
import { ParentDashboardPage } from '../pages/parent/ParentDashboardPage';
import { AddChildPage } from '../pages/parent/AddChildPage';
import { ChildDetailPage } from '../pages/parent/ChildDetailPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      {/* Signed-out only: a signed-in user is sent to their home page. */}
      <Route element={<GuestOnly />}>
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
      </Route>

      {/* Opened from the reset email, signed in or not. */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Any signed-in role. */}
      <Route element={<RequireAuth />}>
        <Route path="/uploads" element={<UploadsPage />} />
        <Route path="/upload" element={<UploadPdfPage />} />
        <Route path="/curriculum/:id" element={<CurriculumDetailPage />} />
        <Route path="/curriculum/:id/personalize" element={<PersonalizationFormPage />} />
        <Route path="/curriculum/:id/lesson" element={<ResumeLesson />} />
        <Route path="/curriculum/:id/lesson/:module/:lesson" element={<LessonPage />} />
        <Route path="/curriculum/:id/lesson/:module/:lesson/quiz" element={<QuizPage />} />
        <Route path="/curriculum/:id/avatar" element={<AvatarChoicePage />} />
        <Route path="/curriculum/:id/avatar/library" element={<AvatarLibraryPage />} />
        <Route path="/curriculum/:id/avatar/upload" element={<AvatarUploadPage />} />
        <Route path="/join-class" element={<JoinClassPage />} />
      </Route>

      {/* Role-only pages. */}
      <Route element={<RequireAuth roles={['teacher']} />}>
        <Route path="/teacher" element={<TeacherDashboardPage />} />
        <Route path="/teacher/invite" element={<TeacherInvitePage />} />
        <Route path="/teacher/upload" element={<UploadPdfPage variant="teacher" />} />
        <Route path="/teacher/students/:id" element={<StudentDetailPage />} />
      </Route>
      <Route element={<RequireAuth roles={['parent']} />}>
        <Route path="/parent" element={<ParentDashboardPage />} />
        <Route path="/parent/children/new" element={<AddChildPage />} />
        <Route path="/parent/children/:id" element={<ChildDetailPage />} />
        <Route path="/parent/children/:id/upload" element={<UploadPdfPage variant="parent" />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
