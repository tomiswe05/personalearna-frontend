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
import type {
  AssignedItemDetail,
  ChildProfile,
  ClassInfo,
  StudentDetail,
  TeacherStudentSummary,
} from '../types/classes';
import type { Avatar, AvatarList, VideoStatusResponse, Voice } from '../types/heygen';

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
    body: {
      title: string;
      description: string;
      file: File;
      assignedTo?: string[]; // teachers: student ids in their class
      childId?: string; // parents: upload for this child
    },
    onProgress?: (percent: number) => void,
    signal?: AbortSignal,
  ) => {
    const form = new FormData();
    form.append('title', body.title);
    form.append('description', body.description);
    form.append('file', body.file);
    for (const studentId of body.assignedTo ?? []) form.append('assignedTo', studentId);
    if (body.childId) form.append('childId', body.childId);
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

  assign: (id: string, studentIds: string[]) =>
    api.post<Curriculum>(`/curriculum/${id}/assign`, { studentIds }).then((r) => r.data),
};

// ── Classes (students) and Teacher dashboard ────────────────────────

export const classesApi = {
  lookup: (code: string) =>
    api.get<ClassInfo>('/classes/lookup', { params: { code } }).then((r) => r.data),

  join: (classCode: string) =>
    api.post<ClassInfo>('/users/join-class', { classCode }).then((r) => r.data),

  mine: () => api.get<ClassInfo[]>('/users/classes').then((r) => r.data),

  leave: (teacherId: string) => api.delete(`/users/classes/${teacherId}`),
};

export const teacherApi = {
  students: () =>
    api.get<TeacherStudentSummary[]>('/curriculum/teacher/students').then((r) => r.data),

  student: (studentId: string) =>
    api.get<StudentDetail>(`/curriculum/teacher/students/${studentId}`).then((r) => r.data),

  removeStudent: (studentId: string) => api.delete(`/curriculum/teacher/students/${studentId}`),
};

// ── Parent: child profiles ──────────────────────────────────────────

export const parentApi = {
  children: () => api.get<ChildProfile[]>('/parent/children').then((r) => r.data),

  child: (id: string) => api.get<ChildProfile>(`/parent/children/${id}`).then((r) => r.data),

  addChild: (body: { name: string; avatarColor: string }) =>
    api.post<ChildProfile>('/parent/children', body).then((r) => r.data),

  updateChild: (id: string, body: { name?: string; avatarColor?: string }) =>
    api.patch<ChildProfile>(`/parent/children/${id}`, body).then((r) => r.data),

  removeChild: (id: string) => api.delete(`/parent/children/${id}`),

  childCurricula: (id: string) =>
    api.get<AssignedItemDetail[]>(`/parent/children/${id}/curricula`).then((r) => r.data),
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

// ── Avatar video ────────────────────────────────────────────────────

export const videoApi = {
  avatars: () => api.get<AvatarList>('/heygen/avatars').then((r) => r.data),

  voices: () => api.get<Voice[]>('/heygen/voices').then((r) => r.data),

  // consent: the user is the person in the photo, or has their permission
  createAvatar: (body: { name: string; photo: File; consent: boolean; voiceId?: string }) => {
    const form = new FormData();
    form.append('name', body.name);
    form.append('photo', body.photo);
    form.append('consent', String(body.consent));
    if (body.voiceId) form.append('voiceId', body.voiceId);
    return api.post<Avatar>('/heygen/avatars', form, { timeout: 0 }).then((r) => r.data);
  },

  deleteAvatar: (id: string) => api.delete(`/heygen/avatars/${id}`),

  // Pick the course's avatar and start (or retry) its lesson videos.
  choose: (userCurriculumId: string, body: { avatarId: string; voiceId?: string }) =>
    api.post<VideoStatusResponse>(`/heygen/video/${userCurriculumId}`, body).then((r) => r.data),

  status: (userCurriculumId: string) =>
    api.get<VideoStatusResponse>(`/heygen/video/${userCurriculumId}/status`).then((r) => r.data),
};

// React Query keys, so pages invalidate the same caches.
export const queryKeys = {
  me: ['me'] as const,
  uploads: ['curricula'] as const,
  upload: (id: string) => ['curricula', id] as const,
  course: (curriculumId: string) => ['course', curriculumId] as const,
  lesson: (ucId: string, m: number, l: number) => ['lesson', ucId, m, l] as const,
  progress: (ucId: string) => ['progress', ucId] as const,
  myClasses: ['classes'] as const,
  roster: ['teacher', 'students'] as const,
  student: (id: string) => ['teacher', 'students', id] as const,
  children: ['children'] as const,
  child: (id: string) => ['children', id] as const,
  childCurricula: (id: string) => ['children', id, 'curricula'] as const,
  avatars: ['avatars'] as const,
  voices: ['voices'] as const,
  videoStatus: (ucId: string) => ['video', ucId] as const,
};
