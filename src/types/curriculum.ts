// Mirrors personalearn-server's responses (app/schemas/curriculum.py and learning.py).

export interface CurriculumMetadata {
  institutionName?: string | null;
  tutorName?: string | null;
  dateCreated?: string | null;
  professorContact?: string | null;
  courseRequirements?: string | null;
  technologyRequirements?: string | null;
  preliminaryInfo?: string | null;
}

export type FileType = 'pdf' | 'docx' | 'doc';

export interface Curriculum {
  _id: string;
  title: string;
  description: string;
  createdBy: string;
  metadata: CurriculumMetadata;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  fileName: string;
  fileType: FileType;
  fileSizeBytes: number;
  // null when the document doesn't record pages
  pageCount: number | null;
  // false for scanned/image-only files with no readable text
  hasText: boolean;
  // true once the user has personalized this material
  hasLesson: boolean;
  // Set when a linked Teacher assigned this material instead of the
  // Student uploading it themselves — drives the "Assigned by" tag on Uploads.
  assignedByTeacherName?: string | null;
  // False for material someone else (e.g. a teacher) shared with you: you can't delete it.
  isOwner: boolean;
}

export interface FileLink {
  url: string;
  expiresIn: number;
  fileType: FileType;
  // true for PDFs (open in a new tab); Word files download instead
  opensInBrowser: boolean;
}

export type LearningStyle = 'visual' | 'audio' | 'reading' | 'kinesthetic';
export type LearningPace = 'slow' | 'moderate' | 'fast';
export type MediaPreference = 'video' | 'audio' | 'text' | 'mixed';

export interface PersonalizationPreferences {
  learningStyle: LearningStyle;
  learningPace: LearningPace;
  mediaPreference: MediaPreference;
  avatarId?: string | null;
  voiceId?: string | null;
  additionalPreferences?: string | null;
}

// Answers stay on the server. correctIndex/explanation are null until the
// question is revealed: answered correctly, or after 3 wrong tries.
export interface Quiz {
  question: string;
  // always 4; answer by index (0-3)
  options: string[];
  attempts: number;
  passed: boolean;
  lastSelectedIndex: number | null;
  revealed: boolean;
  correctIndex: number | null;
  explanation: string | null;
}

export type VideoStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface MicroLesson {
  moduleTitle: string;
  moduleNumber: number;
  lessonNumber: number;
  lessonTitle: string;
  duration: string;
  script: string;
  quizzes: Quiz[];
  quizCount: number;
  isCompleted: boolean;
  // % right on the first try; null until every question has been tried
  quizScore: number | null;
  attempts: number;
  videoUrl?: string | null;
  videoId?: string | null;
  videoStatus?: VideoStatus | null;
  videoThumbnail?: string | null;
  videoDuration?: number | null;
  videoError?: string | null;
}

export interface CourseModule {
  moduleTitle: string;
  moduleNumber: number;
  summary: string;
  recommendedDuration: string;
  lessons: MicroLesson[];
  progressPercentage: number;
  isCompleted: boolean;
}

export type GenerationStatus = 'queued' | 'generating' | 'ready' | 'failed';
export type VideoGenerationStatus = 'not_started' | 'in_progress' | 'completed' | 'failed';

export interface PersonalizedMetadata {
  summary: string;
  learningObjectives: string[];
  keyTakeaways: string[];
  sourceType: string;
  estimatedTotalDuration: string;
}

export interface UserCurriculum {
  _id: string;
  userId: string;
  childId: string | null;
  curriculumId: string;
  courseTitle: string;
  preferences: PersonalizationPreferences;
  avatarConfig: {
    avatarId?: string | null;
    voiceId?: string | null;
    isCustomAvatar: boolean;
    name?: string | null;
  };
  metadata: PersonalizedMetadata;
  modules: CourseModule[];
  totalModules: number;
  overallProgress: number;
  isCompleted: boolean;
  enrolledAt: string;
  // queued -> generating -> ready | failed. Poll until ready or failed.
  generationStatus: GenerationStatus;
  // why generation failed (safe to show); enrolling again retries
  generationError: string | null;
  videoGenerationStatus: VideoGenerationStatus;
  videoGenerationProgress: number;
}

export interface LessonRef {
  moduleNumber: number;
  lessonNumber: number;
}

export interface LessonResponse {
  userCurriculumId: string;
  curriculumId: string;
  courseTitle: string;
  lesson: MicroLesson;
  previous: LessonRef | null;
  next: LessonRef | null;
}

// ── Quizzes and progress ─────────────────────────────────────────────

export interface QuizPosition {
  moduleNumber: number;
  lessonNumber: number;
  // 0-based
  quizIndex: number;
}

export interface LessonProgress {
  moduleNumber: number;
  lessonNumber: number;
  isCompleted: boolean;
  quizScore: number | null;
  attempts: number;
  quizzesPassed: number;
  quizCount: number;
}

export interface AttemptResult {
  isCorrect: boolean;
  attemptNumber: number;
  selectedIndex: number;
  revealed: boolean;
  correctIndex: number | null;
  explanation: string | null;
  // wrong tries left before the answer is shown; null once revealed
  triesBeforeReveal: number | null;
  lesson: LessonProgress;
  lessonJustCompleted: boolean;
  overallProgress: number;
  courseCompleted: boolean;
  courseJustCompleted: boolean;
}

export interface CompleteResult {
  lesson: LessonProgress;
  lessonJustCompleted: boolean;
  overallProgress: number;
  courseCompleted: boolean;
  courseJustCompleted: boolean;
  next: LessonRef | null;
}

export interface ExplainResult {
  explanation: string;
  // false: the tutor explains the mistake without giving the answer away
  answerRevealed: boolean;
}

export interface Progress {
  userCurriculumId: string;
  curriculumId: string;
  courseTitle: string;
  overallProgress: number;
  isCompleted: boolean;
  completedAt: string | null;
  completedLessons: number;
  totalLessons: number;
  averageQuizScore: number | null;
  totalAttempts: number;
  lastActivityAt: string | null;
  // where to resume
  next: LessonRef | null;
  modules: Array<{
    moduleNumber: number;
    moduleTitle: string;
    progressPercentage: number;
    isCompleted: boolean;
    completedLessons: number;
    totalLessons: number;
    lessons: LessonProgress[];
  }>;
}
