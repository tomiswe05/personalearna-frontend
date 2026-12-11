// Avatar video (Milestone 4). Shapes match personalearn-server's /heygen routes.
import type { MediaPreference, VideoGenerationStatus, VideoStatus } from './curriculum';

export interface Avatar {
  // pass as avatarId when choosing; custom avatars have a 24-char id
  id: string;
  name: string;
  gender?: string | null;
  previewImageUrl?: string | null;
  previewVideoUrl?: string | null;
  defaultVoiceId?: string | null;
  isCustom: boolean;
  createdAt?: string | null;
}

export interface AvatarList {
  library: Avatar[];
  // the user's own photo avatars
  custom: Avatar[];
}

export interface Voice {
  id: string;
  name: string;
  language?: string | null;
  gender?: string | null;
  previewAudioUrl?: string | null;
}

export interface LessonVideo {
  moduleNumber: number;
  lessonNumber: number;
  lessonTitle: string;
  // null until the course has an avatar and the lesson is queued
  videoStatus: VideoStatus | null;
  // may be relative to the server (fake provider), see mediaUrl()
  videoUrl: string | null;
  videoThumbnail: string | null;
  videoDuration: number | null;
  videoError: string | null;
}

export interface CourseAvatar {
  avatarId: string | null;
  voiceId: string | null;
  isCustomAvatar: boolean;
  name: string | null;
}

export interface VideoStatusResponse {
  userCurriculumId: string;
  mediaPreference: MediaPreference;
  generationStatus: string;
  avatar: CourseAvatar;
  // poll GET /heygen/video/{ucId}/status while in_progress
  videoGenerationStatus: VideoGenerationStatus;
  videoGenerationProgress: number;
  lessons: LessonVideo[];
}
