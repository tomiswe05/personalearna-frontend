import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorMessage } from '../../api/client';
import { parentApi, queryKeys } from '../../api/endpoints';
import { useAuth } from '../../auth/context';
import { AppHeader } from '../../components/AppHeader';
import { PageError, PageLoading } from '../../components/PageState';
import { ArrowLeftIcon, CheckIcon } from '../../components/icons';
import type { AssignedItemDetail } from '../../types/classes';
import styles from './ChildDetailPage.module.css';

type CompletionStatus = 'done' | 'inProgress' | 'notStarted';

function getStatus(item: AssignedItemDetail): CompletionStatus {
  if (item.isCompleted) return 'done';
  if (item.overallProgress > 0) return 'inProgress';
  return 'notStarted';
}

const STATUS_LABEL: Record<CompletionStatus, string> = {
  done: 'Completed',
  inProgress: 'In progress',
  notStarted: 'Not started',
};

const STATUS_BADGE_CLASS: Record<CompletionStatus, string> = {
  done: 'statusDone',
  inProgress: 'statusInProgress',
  notStarted: 'statusNotStarted',
};

const STATUS_FILL_CLASS: Record<CompletionStatus, string> = {
  done: 'fillDone',
  inProgress: 'fillInProgress',
  notStarted: 'fillNotStarted',
};

export function ChildDetailPage() {
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { enterChildMode } = useAuth();
  const childQuery = useQuery({ queryKey: queryKeys.child(id), queryFn: () => parentApi.child(id) });
  const itemsQuery = useQuery({
    queryKey: queryKeys.childCurricula(id),
    queryFn: () => parentApi.childCurricula(id),
  });
  const removeChild = useMutation({
    mutationFn: () => parentApi.removeChild(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.children });
      navigate('/parent', { replace: true });
    },
  });

  if (childQuery.isPending || itemsQuery.isPending) {
    return (
      <div className={styles.page}>
        <AppHeader />
        <PageLoading />
      </div>
    );
  }
  if (childQuery.isError || itemsQuery.isError) {
    return (
      <div className={styles.page}>
        <AppHeader />
        <PageError
          message={errorMessage(childQuery.error ?? itemsQuery.error)}
          action={
            <button type="button" className={styles.emptyButton} onClick={() => navigate('/parent')}>
              Back to Your Children
            </button>
          }
        />
      </div>
    );
  }

  const child = childQuery.data;
  const childName = child.name;
  const assignedItems = itemsQuery.data;

  function learnAs(curriculumId?: string) {
    enterChildMode({ childId: child.childId, name: child.name });
    navigate(curriculumId ? `/curriculum/${curriculumId}` : '/uploads');
  }

  function handleDelete() {
    const warning = `Delete ${childName}'s profile? Their courses and quiz history will be deleted too. Your uploads stay.`;
    if (window.confirm(warning)) removeChild.mutate();
  }

  return (
    <div className={styles.page}>
      <AppHeader />

      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate('/parent')}>
          <ArrowLeftIcon size={14} />
          Back to Your Children
        </button>
      </div>

      <div className={styles.content}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{childName}</h1>
          <div className={styles.titleActions}>
            <button type="button" className={styles.secondaryButton} onClick={() => learnAs()}>
              Learn as {childName}
            </button>
            <button
              type="button"
              className={styles.uploadButton}
              onClick={() => navigate(`/parent/children/${id}/upload`, { state: { childName } })}
            >
              Upload Material
            </button>
          </div>
        </div>

        {assignedItems.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyTitle}>Nothing uploaded yet</p>
            <p className={styles.emptySubtitle}>
              Upload material for {childName} to see it show up here.
            </p>
            <button
              type="button"
              className={styles.emptyButton}
              onClick={() => navigate(`/parent/children/${id}/upload`, { state: { childName } })}
            >
              Upload Material
            </button>
          </div>
        ) : (
          <div className={styles.itemList}>
            {assignedItems.map((item) => {
              const status = getStatus(item);

              return (
                <button
                  key={item.curriculumId}
                  type="button"
                  className={styles.itemCard}
                  onClick={() => learnAs(item.curriculumId)}
                  aria-label={`Open ${item.title} as ${childName}`}
                >
                  <div className={styles.itemHead}>
                    <div className={styles.itemHeadText}>
                      <p className={styles.itemTitle}>{item.title}</p>
                      {item.courseTitle && item.courseTitle !== item.title && (
                        <p className={styles.itemSubtitle}>{item.courseTitle}</p>
                      )}
                    </div>
                    <span className={`${styles.statusBadge} ${styles[STATUS_BADGE_CLASS[status]]}`}>
                      {status === 'done' && <CheckIcon size={11} strokeWidth={3} />}
                      {STATUS_LABEL[status]}
                    </span>
                  </div>

                  <div className={styles.progressTrack}>
                    <div
                      className={`${styles.progressFill} ${styles[STATUS_FILL_CLASS[status]]}`}
                      style={{ width: `${item.overallProgress}%` }}
                    />
                  </div>
                  <p className={styles.itemMeta}>
                    {item.generationStatus ? `${item.overallProgress}% complete` : 'Not personalized yet'}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        <div className={styles.dangerZone}>
          <button
            type="button"
            className={styles.deleteButton}
            onClick={handleDelete}
            disabled={removeChild.isPending}
          >
            {removeChild.isPending ? 'Deleting…' : `Delete ${childName}'s profile`}
          </button>
          {removeChild.isError && <p className={styles.error}>{errorMessage(removeChild.error)}</p>}
        </div>
      </div>
    </div>
  );
}
