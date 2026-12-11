import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { toApiError } from '../../api/client';
import { classesApi, queryKeys } from '../../api/endpoints';
import { AppHeader } from '../../components/AppHeader';
import type { ClassInfo } from '../../types/classes';
import { ArrowLeftIcon, CheckIcon } from '../../components/icons';
import styles from './JoinClassPage.module.css';

export function JoinClassPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [joinedTeacher, setJoinedTeacher] = useState<string | null>(null);
  // Step 1 looks the code up and shows whose class it is; step 2 joins.
  const [found, setFound] = useState<ClassInfo | null>(null);
  const queryClient = useQueryClient();

  const lookup = useMutation({
    mutationFn: (value: string) => classesApi.lookup(value),
    onSuccess: (info) => setFound(info),
    onError: (err) => {
      const apiError = toApiError(err);
      setError(
        apiError.code === 'CLASS_NOT_FOUND'
          ? "That code doesn't match a class. Double-check it and try again."
          : apiError.message,
      );
    },
  });

  const join = useMutation({
    mutationFn: (classCode: string) => classesApi.join(classCode),
    onSuccess: (info) => {
      setJoinedTeacher(info.teacherName);
      void queryClient.invalidateQueries({ queryKey: queryKeys.myClasses });
      void queryClient.invalidateQueries({ queryKey: queryKeys.uploads });
    },
    onError: (err) => {
      const apiError = toApiError(err);
      if (apiError.code === 'ALREADY_JOINED' && found) {
        setJoinedTeacher(found.teacherName);
        return;
      }
      setError(apiError.message);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = code.replace(/\s+/g, '').toUpperCase();
    if (!value) return;
    setError(null);
    if (found && found.classCode === value) join.mutate(value);
    else lookup.mutate(value);
  }

  return (
    <div className={styles.page}>
      <AppHeader />

      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate('/uploads')}>
          <ArrowLeftIcon size={14} />
          Back to Uploads
        </button>
      </div>

      <div className={styles.content}>
        {joinedTeacher ? (
          <div className={styles.successCard}>
            <span className={styles.successBadge}>
              <CheckIcon size={20} strokeWidth={3} />
            </span>
            <h1 className={styles.title}>You're in!</h1>
            <p className={styles.subtitle}>
              You're now linked to <strong>{joinedTeacher}</strong>'s class. Material they assign
              you will show up in your Uploads.
            </p>
            <button type="button" className={styles.submit} onClick={() => navigate('/uploads')}>
              Go to Uploads
            </button>
          </div>
        ) : (
          <>
            <h1 className={styles.title}>Join a class</h1>
            <p className={styles.subtitle}>
              Enter the code your teacher shared with you to see material they've assigned you.
            </p>

            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.field}>
                <label htmlFor="classCode" className={styles.label}>
                  Class code
                </label>
                <input
                  id="classCode"
                  className={styles.input}
                  placeholder="e.g. K7QPM2XD"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setError(null);
                    setFound(null);
                  }}
                  autoCapitalize="characters"
                  required
                />
              </div>

              {found && !error && (
                <p className={styles.found}>
                  This is <strong>{found.teacherName}</strong>'s class.
                </p>
              )}
              {error && <p className={styles.error}>{error}</p>}

              <button type="submit" className={styles.submit} disabled={lookup.isPending || join.isPending}>
                {lookup.isPending
                  ? 'Checking…'
                  : join.isPending
                    ? 'Joining…'
                    : found
                      ? `Join ${found.teacherName}'s class`
                      : 'Find Class'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
