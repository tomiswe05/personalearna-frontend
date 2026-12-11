import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { errorMessage, toApiError } from '../../api/client';
import { learningApi } from '../../api/endpoints';
import type { AttemptResult, ExplainResult, Quiz } from '../../types/curriculum';
import { AppHeader } from '../../components/AppHeader';
import { PageError, PageLoading } from '../../components/PageState';
import { ArrowLeftIcon, CheckIcon, XIcon } from '../../components/icons';
import { lessonPath, useLesson } from './useLesson';
import styles from './QuizPage.module.css';

const LETTERS = ['A', 'B', 'C', 'D'];

// Answers are checked on the server. The correct option and explanation only
// arrive once a question is "revealed": answered correctly, or after 3 wrong tries.
export function QuizPage() {
  const navigate = useNavigate();
  const { curriculumId, moduleNumber, lessonNumber, validPosition, courseQuery, ready, ucId, lessonQuery, refreshProgress } =
    useLesson();

  // null until the learner moves; until then we show the first open question.
  const [pinnedIndex, setIndex] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [hint, setHint] = useState<ExplainResult | null>(null);
  const [finished, setFinished] = useState(false);

  const quizzes = lessonQuery.data?.lesson.quizzes;

  // Start at the first question not yet answered correctly.
  const firstOpen = quizzes ? Math.max(0, quizzes.findIndex((q) => !q.passed)) : null;
  const index = pinnedIndex ?? firstOpen;

  const position = { moduleNumber, lessonNumber, quizIndex: index ?? 0 };

  const attempt = useMutation({
    mutationFn: (selectedIndex: number) => learningApi.attempt(ucId, { ...position, selectedIndex }),
    onSuccess: (res) => {
      setResult(res);
      setHint(null);
      void refreshProgress();
    },
  });

  const explain = useMutation({
    mutationFn: (selectedIndex: number | undefined) => learningApi.explain(ucId, { ...position, selectedIndex }),
    onSuccess: setHint,
  });

  const complete = useMutation({
    mutationFn: () => learningApi.complete(ucId, moduleNumber, lessonNumber),
    onSuccess: () => refreshProgress(),
  });

  const lessonUrl = lessonPath(curriculumId, moduleNumber, lessonNumber);
  const overviewPath = `/curriculum/${curriculumId}`;

  function shell(children: React.ReactNode) {
    return (
      <div className={styles.page}>
        <AppHeader />
        <div className={styles.backRow}>
          <button type="button" className={styles.backLink} onClick={() => navigate(lessonUrl)}>
            <ArrowLeftIcon size={14} />
            Back to lesson
          </button>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    );
  }

  if (courseQuery.isPending || (ready && validPosition && lessonQuery.isPending)) return shell(<PageLoading />);
  if (courseQuery.isError) {
    return shell(<PageError message={errorMessage(courseQuery.error)} onRetry={() => courseQuery.refetch()} />);
  }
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

  const { lesson, next } = lessonQuery.data;
  if (lesson.quizCount === 0) return <Navigate to={lessonUrl} replace />;
  if (index === null) return shell(<PageLoading />);

  // ── Results ───────────────────────────────────────────────────────
  if (finished) {
    const passed = lesson.quizzes.filter((q) => q.passed).length;
    return shell(
      <div className={styles.summary}>
        <p className={styles.eyebrow}>Quiz results</p>
        <h1 className={styles.summaryTitle}>{lesson.lessonTitle}</h1>
        <div className={styles.scoreRing} aria-label="Score on first try">
          <span className={styles.scoreValue}>{lesson.quizScore ?? '—'}{lesson.quizScore !== null && '%'}</span>
          <span className={styles.scoreLabel}>right first time</span>
        </div>
        <p className={styles.summaryText}>
          {passed} of {lesson.quizCount} question{lesson.quizCount === 1 ? '' : 's'} answered correctly.
          {lesson.isCompleted ? ' This lesson is complete.' : ''}
        </p>
        {complete.isError && <p className={styles.errorText}>{errorMessage(complete.error)}</p>}
        <div className={styles.summaryActions}>
          {!lesson.isCompleted && (
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => complete.mutate()}
              disabled={complete.isPending}
            >
              {complete.isPending ? 'Saving…' : 'Mark lesson complete'}
            </button>
          )}
          {next ? (
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => navigate(lessonPath(curriculumId, next.moduleNumber, next.lessonNumber))}
            >
              Next lesson
            </button>
          ) : (
            <button type="button" className={styles.primaryButton} onClick={() => navigate(overviewPath)}>
              Back to course
            </button>
          )}
        </div>
        <button
          type="button"
          className={styles.textButton}
          onClick={() => {
            setFinished(false);
            goTo(0);
          }}
        >
          Review questions
        </button>
      </div>,
    );
  }

  // ── One question ──────────────────────────────────────────────────
  const quiz: Quiz = lesson.quizzes[index];
  const isLast = index === lesson.quizCount - 1;
  // The latest answer to this question, from this visit or an earlier one.
  const revealed = result?.revealed ?? quiz.revealed;
  const correctIndex = result?.correctIndex ?? quiz.correctIndex;
  const explanation = result?.explanation ?? quiz.explanation;
  const solved = Boolean(result?.isCorrect) || quiz.passed;
  const wrongNow = result !== null && !result.isCorrect;
  const canMoveOn = solved || revealed;

  function goTo(nextIndex: number) {
    setIndex(nextIndex);
    setSelected(null);
    setResult(null);
    setHint(null);
    attempt.reset();
    explain.reset();
  }

  function choose(option: number) {
    if (solved || attempt.isPending) return;
    // Pin the question, so refreshed progress doesn't move us to another one.
    setIndex(index);
    setSelected(option);
    // Picking again after a wrong answer starts a fresh try.
    if (wrongNow) {
      setResult(null);
      setHint(null);
    }
  }

  function optionClass(option: number) {
    const classes = [styles.option];
    if (revealed && correctIndex === option) classes.push(styles.optionCorrect);
    else if (wrongNow && result?.selectedIndex === option) classes.push(styles.optionWrong);
    else if (!result && selected === option) classes.push(styles.optionSelected);
    return classes.join(' ');
  }

  return (
    <div className={styles.page}>
      <AppHeader />
      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate(lessonUrl)}>
          <ArrowLeftIcon size={14} />
          Back to lesson
        </button>
      </div>

      <div className={styles.content}>
        <p className={styles.eyebrow}>
          {lesson.lessonTitle} · Question {index + 1} of {lesson.quizCount}
        </p>
        <div className={styles.dots} aria-hidden="true">
          {lesson.quizzes.map((q, i) => (
            <span
              key={i}
              className={
                i === index ? styles.dotActive : q.passed ? styles.dotDone : styles.dot
              }
            />
          ))}
        </div>

        <h1 className={styles.question}>{quiz.question}</h1>

        <div className={styles.options} role="radiogroup" aria-label="Answer options">
          {quiz.options.map((text, option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected === option}
              className={optionClass(option)}
              onClick={() => choose(option)}
              disabled={solved}
            >
              <span className={styles.letter}>{LETTERS[option]}</span>
              <span className={styles.optionText}>{text}</span>
              {revealed && correctIndex === option && (
                <span className={styles.optionMark}>
                  <CheckIcon size={14} strokeWidth={3} />
                </span>
              )}
              {wrongNow && result?.selectedIndex === option && (
                <span className={styles.optionMark}>
                  <XIcon size={14} strokeWidth={3} />
                </span>
              )}
            </button>
          ))}
        </div>

        <div aria-live="polite">
          {attempt.isError && <p className={styles.errorText}>{errorMessage(attempt.error)}</p>}

          {solved && (
            <div className={styles.feedbackCorrect}>
              <p className={styles.feedbackTitle}>{result ? 'Correct!' : 'You answered this correctly.'}</p>
              {explanation && <p className={styles.feedbackText}>{explanation}</p>}
            </div>
          )}

          {!solved && wrongNow && (
            <div className={styles.feedbackWrong}>
              <p className={styles.feedbackTitle}>Not quite.</p>
              <p className={styles.feedbackText}>
                {revealed
                  ? 'Here’s the right answer, so you can keep going.'
                  : `Pick another answer. ${result.triesBeforeReveal} more tr${result.triesBeforeReveal === 1 ? 'y' : 'ies'} before we show the answer.`}
              </p>
              {revealed && explanation && <p className={styles.feedbackText}>{explanation}</p>}
            </div>
          )}

          {!solved && !wrongNow && revealed && (
            <div className={styles.feedbackWrong}>
              <p className={styles.feedbackTitle}>The answer is shown.</p>
              {explanation && <p className={styles.feedbackText}>{explanation}</p>}
              <p className={styles.feedbackText}>You can still pick it to pass this question.</p>
            </div>
          )}

          {hint && (
            <div className={styles.tutor}>
              <p className={styles.tutorLabel}>Tutor</p>
              <p className={styles.feedbackText}>{hint.explanation}</p>
            </div>
          )}
          {explain.isError && <p className={styles.errorText}>{errorMessage(explain.error)}</p>}
        </div>

        <div className={styles.actions}>
          {wrongNow && !hint && (
            <button
              type="button"
              className={styles.textButton}
              onClick={() => explain.mutate(result?.selectedIndex)}
              disabled={explain.isPending}
            >
              {explain.isPending ? 'Asking the tutor…' : 'Ask the tutor why'}
            </button>
          )}

          <div className={styles.actionsRight}>
            {index > 0 && (
              <button type="button" className={styles.secondaryButton} onClick={() => goTo(index - 1)}>
                Previous
              </button>
            )}
            {canMoveOn && (
              <button
                type="button"
                className={solved ? styles.primaryButton : styles.secondaryButton}
                onClick={() => (isLast ? setFinished(true) : goTo(index + 1))}
              >
                {isLast ? 'See results' : 'Next question'}
              </button>
            )}
            {!solved && (
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => selected !== null && attempt.mutate(selected)}
                disabled={selected === null || attempt.isPending || wrongNow}
              >
                {attempt.isPending ? 'Checking…' : 'Check answer'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
