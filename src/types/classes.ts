// Mirrors GET /classes/lookup, POST /users/join-class and GET /users/classes
export interface ClassInfo {
  teacherId: string;
  teacherName: string;
  classCode: string;
  joinedAt?: string | null;
}

// Mirrors GET /curriculum/teacher/students
export interface TeacherStudentSummary {
  studentId: string;
  name: string;
  joinedAt: string;
  totalAssigned: number;
  completedCount: number;
}

// Mirrors one item of GET /curriculum/teacher/students/:studentId and
// GET /parent/children/:id/curricula. Deliberately excludes the learner's
// preferences and avatar choices, which stay private to them.
export interface AssignedItemDetail {
  curriculumId: string;
  title: string;
  courseTitle?: string | null;
  generationStatus?: 'queued' | 'generating' | 'ready' | 'failed' | null;
  overallProgress: number;
  isCompleted: boolean;
  enrolledAt?: string | null;
  lastActivityAt?: string | null;
}

// Mirrors GET /curriculum/teacher/students/:studentId
export interface StudentDetail {
  studentId: string;
  name: string;
  joinedAt: string;
  items: AssignedItemDetail[];
}

// A parent-managed profile: no account of its own (no email or password).
// Mirrors GET /parent/children (with a progress summary).
export interface ChildProfile {
  childId: string;
  name: string;
  avatarColor: string;
  createdAt: string;
  totalAssigned: number;
  completedCount: number;
}
