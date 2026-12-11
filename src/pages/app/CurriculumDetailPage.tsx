import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage, toApiError } from '../../api/client';
import { curriculumApi, learningApi, queryKeys } from '../../api/endpoints';
import type { Curriculum, UserCurriculum } from '../../types/curriculum';
import { AppHeader } from '../../components/AppHeader';
import { PageError, PageLoading, Spinner } from '../../components/PageState';
import { ArrowLeftIcon, FileIcon } from '../../components/icons';
import { PersonalizedOverview } from './PersonalizedOverview';
import { CourseVideoBanner } from './LessonVideo';
import { wantsVideo } from './useVideo';
import { overviewFromCourse } from './overviewFromCourse';
import styles from './CurriculumDetailPage.module.css';

// How often to check on a course that is still being built.
const POLL_MS = 2500;

function formatDate(dateString?: string) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isBuilding(course: UserCurriculum | undefined) {
  return course?.generationStatus === 'queued' || course?.generationStatus === 'generating';
}

export function CurriculumDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id = '' } = useParams<{ id: string }>();
  const [fileError, setFileError] = useState<string | null>(null);

  const curriculumQuery = useQuery({
    queryKey: queryKeys.upload(id),
    queryFn: () => curriculumApi.get(id),
  });
  const curriculum = curriculumQuery.data;

  // The personalized course, once there is one. Polls while it's being built.
  const courseQuery = useQuery({
    queryKey: queryKeys.course(id),
    queryFn: () => learningApi.course(id),
    enabled: Boolean(curriculum?.hasLesson),
    refetchInterval: (query) => (isBuilding(query.state.data) ? POLL_MS : false),
    staleTime: 0,
  });
  const course = courseQuery.data;

  // Retrying a failed course enrolls again with the same answers.
  const retryMutation = useMutation({
    mutationFn: (failed: UserCurriculum) => learningApi.enroll(id, failed.preferences),
    onSuccess: (queued) => queryClient.setQueryData(queryKeys.course(id), queued),
  });

  async function handleViewFile(target: Curriculum) {
    setFileError(null);
    // Open the tab now, while we still have the click; browsers block pop-ups
    // opened after an await. Word files download instead of opening.
    const tab = target.fileType === 'pdf' ? window.open('about:blank', '_blank') : null;
    try {
      const link = await curriculumApi.fileLink(id);
      if (tab) {
        tab.opener = null;
        tab.location.href = link.url;
      } else {
        window.location.assign(link.url);
      }
    } catch (err) {
      tab?.close();
      setFileError(errorMessage(err));
    }
  }

  function handlePersonalize() {
    navigate(`/curriculum/${id}/personalize`);
  }

  function shell(children: React.ReactNode) {
    return (
      <div className={styles.page}>
        <AppHeader />
        <div className={styles.backRow}>
          <button type="button" className={styles.backLink} onClick={() => navigate('/uploads')}>
            <ArrowLeftIcon size={14} />
            Back
          </button>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    );
  }

  if (curriculumQuery.isPending) return shell(<PageLoading />);

  if (curriculumQuery.isError || !curriculum) {
    const notFound = toApiError(curriculumQuery.error).status === 404;
    return shell(
      <PageError
        message={
          notFound
            ? "We couldn't find that upload. It may have been deleted."
            : errorMessage(curriculumQuery.error)
        }
        onRetry={notFound ? undefined : () => curriculumQuery.refetch()}
      />,
    );
  }

  // A course exists: show it (or its progress while it's being built).
  // A 404 here means the course was removed, so fall through to "Personalize".
  const courseMissing = toApiError(courseQuery.error).status === 404;
  if (curriculum.hasLesson && !courseMissing) {
    if (courseQuery.isPending) return shell(<PageLoading label="Loading your course…" />);
    if (courseQuery.isError || !course) {
      return shell(<PageError message={errorMessage(courseQuery.error)} onRetry={() => courseQuery.refetch()} />);
    }

    if (isBuilding(course)) {
      return shell(
        <div className={styles.statusCard}>
          <Spinner label="Building your course" />
          <h1 className={styles.statusTitle}>Building your course…</h1>
          <p className={styles.statusText}>
            {course.generationStatus === 'queued'
              ? 'Getting started. This usually takes under a minute.'
              : 'Writing your modules, lessons and quizzes. You can leave this page; we’ll keep going.'}
          </p>
        </div>,
      );
    }

    if (course.generationStatus === 'failed') {
      return shell(
        <div className={styles.statusCard}>
          <h1 className={styles.statusTitle}>We couldn't build this course</h1>
          <p className={styles.statusText}>
            {course.generationError ?? 'Something went wrong while building your course.'}
          </p>
          {retryMutation.isError && <p className={styles.errorText}>{errorMessage(retryMutation.error)}</p>}
          <div className={styles.statusActions}>
            <button
              type="button"
              className={styles.personalizeButton}
              onClick={() => retryMutation.mutate(course)}
              disabled={retryMutation.isPending}
            >
              {retryMutation.isPending ? 'Retrying…' : 'Try again'}
            </button>
            <button type="button" className={styles.viewPdfButton} onClick={handlePersonalize}>
              Change preferences
            </button>
          </div>
        </div>,
      );
    }

    return shell(
      <>
        {wantsVideo(course) && <CourseVideoBanner curriculumId={id} ucId={course._id} />}
        <PersonalizedOverview
          overview={overviewFromCourse(course)}
          onContinue={() => navigate(`/curriculum/${id}/lesson`)}
          onOpenLesson={(m, l) => navigate(`/curriculum/${id}/lesson/${m}/${l}`)}
        />
      </>,
    );
  }

  return shell(
    <>
      <h1 className={styles.title}>{curriculum.title}</h1>
      <p className={styles.meta}>Uploaded {formatDate(curriculum.createdAt)}</p>
      <p className={styles.description}>{curriculum.description}</p>

      <button type="button" className={styles.viewPdfButton} onClick={() => handleViewFile(curriculum)}>
        <FileIcon size={14} />
        {curriculum.fileType === 'pdf' ? 'View PDF' : 'Download document'}
      </button>
      {fileError && <p className={styles.errorText}>{fileError}</p>}

      {!curriculum.hasText && (
        <p className={styles.warning}>
          We couldn't find any readable text in this file (it may be a scan). Try uploading a version
          with selectable text.
        </p>
      )}

      <div className={styles.callout}>
        <div className={styles.calloutText}>
          <p className={styles.calloutTitle}>Ready to make this yours?</p>
          <p className={styles.calloutSubtitle}>
            Turn this into a personalized lesson made just for you.
          </p>
        </div>
        <button
          type="button"
          className={styles.personalizeButton}
          onClick={handlePersonalize}
          disabled={!curriculum.hasText}
        >
          Personalize
        </button>
      </div>
    </>,
  );
}
