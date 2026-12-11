import { useNavigate } from 'react-router';
import { errorMessage } from '../../api/client';
import { Spinner } from '../../components/PageState';
import type { VideoStatusResponse } from '../../types/heygen';
import { mediaUrl, useChooseAvatar, useVideoStatus } from './useVideo';
import styles from './LessonVideo.module.css';

interface Props {
  curriculumId: string;
  ucId: string;
}

function avatarLine(status: VideoStatusResponse) {
  return status.avatar.name ? `Taught by ${status.avatar.name}` : 'Avatar chosen';
}

// Course overview: where the course's videos are at, and what to do next.
export function CourseVideoBanner({ curriculumId, ucId }: Props) {
  const navigate = useNavigate();
  const statusQuery = useVideoStatus(ucId, true);
  const choose = useChooseAvatar(curriculumId, ucId);
  const status = statusQuery.data;
  const chooseAvatar = () => navigate(`/curriculum/${curriculumId}/avatar`);

  if (statusQuery.isError) {
    return (
      <div className={styles.banner} data-testid="video-banner">
        <p className={styles.bannerText}>We couldn't check on your videos. {errorMessage(statusQuery.error)}</p>
        <button type="button" className={styles.linkButton} onClick={() => statusQuery.refetch()}>
          Try again
        </button>
      </div>
    );
  }
  if (!status) return null;

  if (!status.avatar.avatarId) {
    return (
      <div className={styles.banner} data-testid="video-banner">
        <div>
          <p className={styles.bannerTitle}>Get video lessons</p>
          <p className={styles.bannerText}>Choose who teaches you and each lesson becomes a short video.</p>
        </div>
        <button type="button" className={styles.primaryButton} onClick={chooseAvatar}>
          Choose avatar
        </button>
      </div>
    );
  }

  const failed = status.lessons.filter((l) => l.videoStatus === 'failed').length;
  if (status.videoGenerationStatus === 'completed' && failed === 0) {
    return (
      <div className={styles.banner} data-testid="video-banner">
        <div>
          <p className={styles.bannerTitle}>Your videos are ready</p>
          <p className={styles.bannerText}>{avatarLine(status)}</p>
        </div>
        <button type="button" className={styles.linkButton} onClick={chooseAvatar}>
          Change avatar
        </button>
      </div>
    );
  }

  if (status.videoGenerationStatus === 'failed' || (status.videoGenerationStatus === 'completed' && failed > 0)) {
    return (
      <div className={styles.banner} data-testid="video-banner">
        <div>
          <p className={styles.bannerTitle}>
            {failed === 1 ? "One video couldn't be made" : `${failed} videos couldn't be made`}
          </p>
          <p className={styles.bannerText}>
            {choose.isError ? errorMessage(choose.error) : `${avatarLine(status)}. You can still read those lessons.`}
          </p>
        </div>
        <div className={styles.bannerActions}>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={choose.isPending}
            onClick={() =>
              choose.mutate({ avatarId: status.avatar.avatarId!, voiceId: status.avatar.voiceId ?? undefined })
            }
          >
            {choose.isPending ? 'Retrying…' : 'Try again'}
          </button>
          <button type="button" className={styles.linkButton} onClick={chooseAvatar}>
            Change avatar
          </button>
        </div>
      </div>
    );
  }

  // Being made (or about to start).
  const progress = status.videoGenerationProgress;
  return (
    <div className={styles.banner} data-testid="video-banner">
      <div className={styles.bannerGrow}>
        <p className={styles.bannerTitle}>Making your videos… {progress}%</p>
        <p className={styles.bannerText}>{avatarLine(status)}. You can start reading while you wait.</p>
        <div className={styles.track}>
          <div className={styles.fill} style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}

interface LessonProps extends Props {
  moduleNumber: number;
  lessonNumber: number;
}

// Lesson page: the lesson's video, or where it's at.
export function LessonVideo({ curriculumId, ucId, moduleNumber, lessonNumber }: LessonProps) {
  const navigate = useNavigate();
  const statusQuery = useVideoStatus(ucId, true);
  const choose = useChooseAvatar(curriculumId, ucId);
  const status = statusQuery.data;
  if (!status) return null;

  const video = status.lessons.find((l) => l.moduleNumber === moduleNumber && l.lessonNumber === lessonNumber);

  if (!status.avatar.avatarId) {
    return (
      <div className={styles.placeholder} data-testid="lesson-video">
        <p className={styles.placeholderTitle}>Watch this lesson as a video</p>
        <p className={styles.bannerText}>Choose an avatar and we'll make a short video for each lesson.</p>
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => navigate(`/curriculum/${curriculumId}/avatar`)}
        >
          Choose avatar
        </button>
      </div>
    );
  }

  if (video?.videoStatus === 'completed' && video.videoUrl) {
    return (
      <div className={styles.player} data-testid="lesson-video">
        <video
          className={styles.video}
          src={mediaUrl(video.videoUrl)}
          poster={mediaUrl(video.videoThumbnail)}
          controls
          playsInline
          preload="metadata"
          aria-label={`Video: ${video.lessonTitle}`}
        />
      </div>
    );
  }

  if (video?.videoStatus === 'failed') {
    return (
      <div className={styles.placeholder} data-testid="lesson-video">
        <p className={styles.placeholderTitle}>This video couldn't be made</p>
        <p className={styles.bannerText}>
          {choose.isError ? errorMessage(choose.error) : (video.videoError ?? 'Something went wrong.')} You can
          still read the lesson below.
        </p>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={choose.isPending}
          onClick={() =>
            choose.mutate({ avatarId: status.avatar.avatarId!, voiceId: status.avatar.voiceId ?? undefined })
          }
        >
          {choose.isPending ? 'Retrying…' : 'Try again'}
        </button>
      </div>
    );
  }

  return (
    <div className={styles.placeholder} data-testid="lesson-video">
      <Spinner label="Making your video" />
      <p className={styles.placeholderTitle}>Your video is being made</p>
      <p className={styles.bannerText}>
        {avatarLine(status)}. It usually takes a few minutes; read the lesson below meanwhile.
      </p>
    </div>
  );
}
