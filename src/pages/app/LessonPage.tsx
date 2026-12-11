import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { errorMessage, toApiError } from '../../api/client';
import { learningApi, queryKeys } from '../../api/endpoints';
import { AppHeader } from '../../components/AppHeader';
import { PageError, PageLoading } from '../../components/PageState';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from '../../components/icons';
import { LessonVideo } from './LessonVideo';
import { lessonPath, useLesson } from './useLesson';
import { wantsVideo } from './useVideo';
import styles from './LessonPage.module.css';

// /curriculum/:id/lesson (the overview's "Continue Learning") goes to the
// first lesson not yet completed, or the first lesson if all are done.
export function ResumeLesson() {
  const { id = '' } = useParams<{ id: string }>();
  const courseQuery = useQuery({
    queryKey: queryKeys.course(id),
    queryFn: () => learningApi.course(id),
  });
  const course = courseQuery.data;

  if (courseQuery.isPending) return <PageLoading />;
  if (!course || course.generationStatus !== 'ready') return <Navigate to={`/curriculum/${id}`} replace />;

  const lessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ m: m.moduleNumber, l })));
  const target = lessons.find((x) => !x.l.isCompleted) ?? lessons[0];
  if (!target) return <Navigate to={`/curriculum/${id}`} replace />;
  return <Navigate to={lessonPath(id, target.m, target.l.lessonNumber)} replace />;
}

export function LessonPage() {
  const navigate = useNavigate();
  const { curriculumId, moduleNumber, lessonNumber, validPosition, courseQuery, course, ready, ucId, lessonQuery, refreshProgress } =
    useLesson();
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    function handleScroll() {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setReadProgress(scrollable > 0 ? Math.min(100, Math.round((window.scrollY / scrollable) * 100)) : 100);
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lessonQuery.data]);

  // A new lesson starts at the top of the page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [moduleNumber, lessonNumber]);

  const complete = useMutation({
    mutationFn: () => learningApi.complete(ucId, moduleNumber, lessonNumber),
    onSuccess: () => refreshProgress(),
  });

  const overviewPath = `/curriculum/${curriculumId}`;

  function shell(children: React.ReactNode) {
    return (
      <div className={styles.page}>
        <AppHeader />
        <div className={styles.backRow}>
          <button type="button" className={styles.backLink} onClick={() => navigate(overviewPath)}>
            <ArrowLeftIcon size={14} />
            Back to course
          </button>
        </div>
        {children}
      </div>
    );
  }

  if (courseQuery.isPending || (ready && validPosition && lessonQuery.isPending)) return shell(<PageLoading />);
  if (courseQuery.isError) {
    return shell(<PageError message={errorMessage(courseQuery.error)} onRetry={() => courseQuery.refetch()} />);
  }
  // Still being built (or failed): the overview shows the status.
  if (!ready) return <Navigate to={overviewPath} replace />;
  if (!validPosition || lessonQuery.isError || !lessonQuery.data) {
    const notFound = !validPosition || toApiError(lessonQuery.error).status === 404;
    return shell(
      <PageError
        message={notFound ? "We couldn't find that lesson." : errorMessage(lessonQuery.error)}
        onRetry={notFound ? undefined : () => lessonQuery.refetch()}
      />,
    );
  }

  const { lesson, previous, next } = lessonQuery.data;
  const paragraphs = lesson.script.split(/\n\s*\n/);
  const hasQuiz = lesson.quizCount > 0;
  const quizPassed = lesson.quizzes.filter((q) => q.passed).length;

  function handleTakeQuiz() {
    navigate(`${lessonPath(curriculumId, moduleNumber, lessonNumber)}/quiz`);
  }

  return (
    <div className={styles.page}>
      <div className={styles.progressTrack}>
        <div className={styles.progressFill} style={{ width: `${readProgress}%` }} />
      </div>

      <AppHeader />

      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate(overviewPath)}>
          <ArrowLeftIcon size={14} />
          Back to course
        </button>
      </div>

      <div className={styles.content}>
        <p className={styles.moduleLabel}>
          Module {lesson.moduleNumber} · {lesson.moduleTitle}
        </p>
        <h1 className={styles.title}>{lesson.lessonTitle}</h1>
        <p className={styles.duration}>
          {lesson.duration}
          {lesson.isCompleted && (
            <span className={styles.completedTag}>
              <CheckIcon size={11} strokeWidth={3} /> Completed
            </span>
          )}
        </p>

        {wantsVideo(course) && (
          <LessonVideo
            curriculumId={curriculumId}
            ucId={ucId}
            moduleNumber={moduleNumber}
            lessonNumber={lessonNumber}
          />
        )}

        <div className={styles.script}>
          {paragraphs.map((paragraph, index) => (
            <p key={index} className={styles.paragraph}>
              {paragraph}
            </p>
          ))}
        </div>

        <nav className={styles.lessonNav} aria-label="Lessons">
          {previous ? (
            <button
              type="button"
              className={styles.lessonNavButton}
              onClick={() => navigate(lessonPath(curriculumId, previous.moduleNumber, previous.lessonNumber))}
            >
              <ArrowLeftIcon size={14} />
              Previous lesson
            </button>
          ) : (
            <span />
          )}
          {next ? (
            <button
              type="button"
              className={styles.lessonNavButton}
              onClick={() => navigate(lessonPath(curriculumId, next.moduleNumber, next.lessonNumber))}
            >
              Next lesson
              <ArrowRightIcon size={14} />
            </button>
          ) : (
            <button type="button" className={styles.lessonNavButton} onClick={() => navigate(overviewPath)}>
              Back to course
              <ArrowRightIcon size={14} />
            </button>
          )}
        </nav>
      </div>

      <div className={styles.quizBar}>
        <div className={styles.quizBarInner}>
          <div className={styles.quizPromptText}>
            <p className={styles.quizPromptTitle}>
              {lesson.isCompleted
                ? 'Lesson complete'
                : hasQuiz
                  ? 'Ready to check your understanding?'
                  : 'Finished reading?'}
            </p>
            <p className={styles.quizPromptSubtitle}>
              {complete.isError
                ? errorMessage(complete.error)
                : hasQuiz
                  ? quizPassed > 0
                    ? `${quizPassed} of ${lesson.quizCount} question${lesson.quizCount === 1 ? '' : 's'} answered correctly.`
                    : `${lesson.quizCount} quick question${lesson.quizCount === 1 ? '' : 's'} based on this lesson.`
                  : 'Mark this lesson complete to update your progress.'}
            </p>
          </div>
          <div className={styles.quizActions}>
            {!lesson.isCompleted && (
              <button
                type="button"
                className={hasQuiz ? styles.secondaryButton : styles.quizButton}
                onClick={() => complete.mutate()}
                disabled={complete.isPending}
              >
                {complete.isPending ? 'Saving…' : 'Mark complete'}
              </button>
            )}
            {hasQuiz && (
              <button type="button" className={styles.quizButton} onClick={handleTakeQuiz}>
                {quizPassed === lesson.quizCount ? 'Review the Quiz' : 'Take the Quiz'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
