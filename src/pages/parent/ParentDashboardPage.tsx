import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { errorMessage } from '../../api/client';
import { parentApi, queryKeys } from '../../api/endpoints';
import { AppHeader } from '../../components/AppHeader';
import { PageError, PageLoading } from '../../components/PageState';
import { PlusIcon, UsersIcon } from '../../components/icons';
import styles from './ParentDashboardPage.module.css';

function getInitial(name: string) {
  return name.charAt(0).toUpperCase();
}

export function ParentDashboardPage() {
  const navigate = useNavigate();
  const childrenQuery = useQuery({ queryKey: queryKeys.children, queryFn: parentApi.children });

  return (
    <div className={styles.page}>
      <AppHeader />

      <div className={styles.content}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>Your Children</h1>
          <button type="button" className={styles.addButton} onClick={() => navigate('/parent/children/new')}>
            Add Child
            <PlusIcon size={14} />
          </button>
        </div>

        {childrenQuery.isPending ? (
          <PageLoading label="Loading your children…" />
        ) : childrenQuery.isError ? (
          <PageError message={errorMessage(childrenQuery.error)} onRetry={() => void childrenQuery.refetch()} />
        ) : childrenQuery.data.length === 0 ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>
              <UsersIcon size={24} />
            </span>
            <h2 className={styles.emptyTitle}>No children added yet</h2>
            <p className={styles.emptySubtitle}>
              Add your child's profile to start uploading and personalizing lessons for them.
            </p>
            <button type="button" className={styles.emptyButton} onClick={() => navigate('/parent/children/new')}>
              Add Child
            </button>
          </div>
        ) : (
          <div className={styles.cardGrid}>
            {childrenQuery.data.map((child) => (
              <button
                key={child.childId}
                type="button"
                className={styles.card}
                onClick={() => navigate(`/parent/children/${child.childId}`)}
              >
                <span className={styles.avatar} style={{ background: child.avatarColor }}>
                  {getInitial(child.name)}
                </span>
                <span className={styles.name}>{child.name}</span>
                <span className={styles.meta}>
                  {child.totalAssigned === 0
                    ? 'Nothing set yet'
                    : `${child.completedCount} of ${child.totalAssigned} completed`}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
