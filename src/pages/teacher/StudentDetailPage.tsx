import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { errorMessage } from '../../api/client';
import { queryKeys, teacherApi } from '../../api/endpoints';
import { AppHeader } from '../../components/AppHeader';
import { PageError, PageLoading } from '../../components/PageState';
import { ArrowLeftIcon, CheckIcon } from '../../components/icons';
import type { AssignedItemDetail } from '../../types/classes';
import styles from './StudentDetailPage.module.css';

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

// Separate, higher-contrast set for the bare progress-bar mark (validated
// against our page surface, same values used on the Teacher Dashboard chart)
// — the softer badge colors above only pass contrast on their own tinted
// pill background, not as a bar sitting directly on the page surface.
const STATUS_FILL_CLASS: Record<CompletionStatus, string> = {
  done: 'fillDone',
  inProgress: 'fillInProgress',
  notStarted: 'fillNotStarted',
};

function formatDate(dateString?: string | null) {
  if (!dateString) return null;
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StudentDetailPage() {
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const detailQuery = useQuery({ queryKey: queryKeys.student(id), queryFn: () => teacherApi.student(id) });
  const remove = useMutation({
    mutationFn: () => teacherApi.removeStudent(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.roster });
      navigate('/teacher', { replace: true });
    },
  });

  if (detailQuery.isPending || detailQuery.isError) {
    return (
      <div className={styles.page}>
        <AppHeader />
        {detailQuery.isPending ? (
          <PageLoading />
        ) : (
          <PageError
            message={errorMessage(detailQuery.error)}
            action={
              <button type="button" className={styles.emptyButton} onClick={() => navigate('/teacher')}>
                Back to Dashboard
              </button>
            }
          />
        )}
      </div>
    );
  }

  const studentName = detailQuery.data.name;
  const assignedItems = detailQuery.data.items;

  function handleRemove() {
    if (window.confirm(`Remove ${studentName} from your class? Your material will be unassigned from them.`)) {
      remove.mutate();
    }
  }

  return (
    <div className={styles.page}>
      <AppHeader />

      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate('/teacher')}>
          <ArrowLeftIcon size={14} />
          Back to Dashboard
        </button>
      </div>

      <div className={styles.content}>
        <h1 className={styles.title}>{studentName}</h1>
        <p className={styles.subtitle}>
          {assignedItems.length} item{assignedItems.length === 1 ? '' : 's'} assigned
        </p>

        {assignedItems.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyTitle}>Nothing assigned yet</p>
            <p className={styles.emptySubtitle}>Upload material and assign it to {studentName} to see it here.</p>
            <button type="button" className={styles.emptyButton} onClick={() => navigate('/teacher/upload')}>
              Upload Material
            </button>
          </div>
        ) : (
          <div className={styles.tableScroll}>
            <div className={styles.table}>
              <div className={styles.tableHead}>
                <span>Material</span>
                <span>Status</span>
                <span>Progress</span>
                <span>Started</span>
              </div>

              {assignedItems.map((item) => {
                const status = getStatus(item);
                const enrolledLabel = formatDate(item.enrolledAt);

                return (
                  <div key={item.curriculumId} className={styles.row}>
                    <div className={styles.materialCell}>
                      <p className={styles.itemTitle}>{item.title}</p>
                      {item.courseTitle && item.courseTitle !== item.title && (
                        <p className={styles.itemSubtitle}>{item.courseTitle}</p>
                      )}
                    </div>

                    <span className={`${styles.statusBadge} ${styles[STATUS_BADGE_CLASS[status]]}`}>
                      {status === 'done' && <CheckIcon size={11} strokeWidth={3} />}
                      {STATUS_LABEL[status]}
                    </span>

                    <div className={styles.progressCell}>
                      <div className={styles.progressTrack}>
                        <div
                          className={`${styles.progressFill} ${styles[STATUS_FILL_CLASS[status]]}`}
                          style={{ width: `${item.overallProgress}%` }}
                        />
                      </div>
                      <span className={styles.progressPercent}>{item.overallProgress}%</span>
                    </div>

                    <span className={styles.startedCell}>{enrolledLabel ?? 'Not started'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className={styles.dangerZone}>
          <button type="button" className={styles.removeButton} onClick={handleRemove} disabled={remove.isPending}>
            {remove.isPending ? 'Removing…' : 'Remove from class'}
          </button>
          {remove.isError && <p className={styles.error}>{errorMessage(remove.error)}</p>}
        </div>
      </div>
    </div>
  );
}
