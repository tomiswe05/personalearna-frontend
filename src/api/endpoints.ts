// One typed function per server endpoint. Paths match personalearn-server.
import { api } from './client';
import type { AuthResponse, SignupRole, User } from '../types/user';
import type {
  AttemptResult,
  CompleteResult,
  Curriculum,
  ExplainResult,
  FileLink,
  LessonResponse,
  PersonalizationPreferences,
  Progress,
  QuizPosition,
  UserCurriculum,
} from '../types/curriculum';

// ── Auth ────────────────────────────────────────────────────────────

export const authApi = {
  signup: (body: { name: string; email: string; password: string; role: SignupRole }) =>
    api.post<{ message: string; email: string }>('/users/signup', body).then((r) => r.data),

  verifyEmail: (body: { email: string; code: string }) =>
    api.post<AuthResponse>('/users/verify-email', body).then((r) => r.data),

  resendCode: (email: string) =>
    api
      .post<{ message: string; retryAfterSeconds: number }>('/users/resend-verification-code', { email })
      .then((r) => r.data),

  login: (body: { email: string; password: string }) =>
    api.post<AuthResponse>('/users/login', body).then((r) => r.data),

  me: () => api.get<User>('/users/me').then((r) => r.data),

  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),

  forgotPassword: (email: string) =>
    api.post<{ message: string }>('/auth/forgot-password', { email }).then((r) => r.data),

  resetPassword: (body: { token: string; password: string }) =>
    api.post<{ message: string }>('/auth/reset-password', body).then((r) => r.data),
};

// ── Curriculum (uploads) ────────────────────────────────────────────

export const curriculumApi = {
  list: () => api.get<Curriculum[]>('/curriculum').then((r) => r.data),

  get: (id: string) => api.get<Curriculum>(`/curriculum/${id}`).then((r) => r.data),

  create: (
    body: { title: string; description: string; file: File },
    onProgress?: (percent: number) => void,
    signal?: AbortSignal,
  ) => {
    const form = new FormData();
    form.append('title', body.title);
    form.append('description', body.description);
    form.append('file', body.file);
    return api
      .post<Curriculum>('/curriculum/create', form, {
        signal,
        timeout: 0, // big files on slow connections
        onUploadProgress: (event) => {
          if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100));
        },
      })
      .then((r) => r.data);
  },

  remove: (id: string) => api.delete(`/curriculum/${id}`),

  fileLink: (id: string) => api.get<FileLink>(`/curriculum/${id}/file`).then((r) => r.data),
};

// ── Learning ────────────────────────────────────────────────────────

export const learningApi = {
  enroll: (curriculumId: string, preferences: PersonalizationPreferences) =>
    api.post<UserCurriculum>(`/curriculum/${curriculumId}/enroll`, preferences).then((r) => r.data),

  course: (curriculumId: string) =>
    api.get<UserCurriculum>(`/curriculum/${curriculumId}/user-curriculum`).then((r) => r.data),

  lesson: (userCurriculumId: string, moduleNumber: number, lessonNumber: number) =>
    api
      .get<LessonResponse>(`/user-curricula/${userCurriculumId}/lessons/${moduleNumber}/${lessonNumber}`)
      .then((r) => r.data),

  attempt: (userCurriculumId: string, body: QuizPosition & { selectedIndex: number }) =>
    api.post<AttemptResult>(`/curriculum/${userCurriculumId}/attempt`, body).then((r) => r.data),

  explain: (userCurriculumId: string, body: QuizPosition & { selectedIndex?: number }) =>
    api.post<ExplainResult>(`/curriculum/${userCurriculumId}/explain`, body).then((r) => r.data),

  complete: (userCurriculumId: string, moduleNumber: number, lessonNumber: number) =>
    api
      .post<CompleteResult>(
        `/user-curricula/${userCurriculumId}/lessons/${moduleNumber}/${lessonNumber}/complete`,
      )
      .then((r) => r.data),

  progress: (userCurriculumId: string) =>
    api.get<Progress>(`/progress/${userCurriculumId}`).then((r) => r.data),
};

// React Query keys, so pages invalidate the same caches.
export const queryKeys = {
  me: ['me'] as const,
  uploads: ['curricula'] as const,
  upload: (id: string) => ['curricula', id] as const,
  course: (curriculumId: string) => ['course', curriculumId] as const,
  lesson: (ucId: string, m: number, l: number) => ['lesson', ucId, m, l] as const,
  progress: (ucId: string) => ['progress', ucId] as const,
};
