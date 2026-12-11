import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '../../api/client';
import { curriculumApi, queryKeys } from '../../api/endpoints';
import type { Curriculum } from '../../types/curriculum';
import { useAuth } from '../../auth/context';
import { AppHeader } from '../../components/AppHeader';
import { PageError, PageLoading } from '../../components/PageState';
import { PlusIcon, TableIcon, CardIcon, SearchIcon, TrashIcon } from '../../components/icons';
import styles from './UploadsPage.module.css';

type ViewMode = 'table' | 'card';

function StatusBadge({ hasLesson }: { hasLesson: boolean }) {
  return (
    <span className={hasLesson ? styles.statusDone : styles.statusPending}>
      <span className={styles.statusDot} />
      {hasLesson ? 'Personalized' : 'Not started'}
    </span>
  );
}

function DateOrAssignedTag({ upload, dateClassName }: { upload: Curriculum; dateClassName: string }) {
  if (upload.assignedByTeacherName) {
    return <span className={styles.assignedTag}>Assigned by {upload.assignedByTeacherName}</span>;
  }
  return <span className={dateClassName}>{formatDate(upload.createdAt)}</span>;
}

function formatDate(dateString?: string) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function UploadsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, activeChild } = useAuth();
  // Material shared with you (by a teacher) or viewed as a child can't be deleted here.
  const canDelete = (upload: Curriculum) => upload.isOwner !== false && !activeChild;
  const uploadPath = activeChild ? `/parent/children/${activeChild.childId}/upload` : '/upload';
  const uploadsQuery = useQuery({ queryKey: queryKeys.uploads, queryFn: curriculumApi.list });
  const uploads = uploadsQuery.data ?? [];
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredUploads = uploads.filter((upload) =>
    upload.title.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  // The card/table toggle is a mobile & tablet thing only — force back to
  // table view if the window is resized up to desktop width, so a choice
  // made on a small screen doesn't linger once there's room for the table.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1025px)');

    function handleChange(event: MediaQueryListEvent) {
      if (event.matches) setViewMode('table');
    }

    desktop.addEventListener('change', handleChange);
    return () => desktop.removeEventListener('change', handleChange);
  }, []);

  // Deleting also removes the file and any personalized course made from it.
  const deleteMutation = useMutation({
    mutationFn: (id: string) => curriculumApi.remove(id),
    onSuccess: (_, id) => {
      queryClient.setQueryData<Curriculum[]>(queryKeys.uploads, (prev) =>
        prev?.filter((upload) => upload._id !== id),
      );
      queryClient.removeQueries({ queryKey: queryKeys.upload(id) });
      queryClient.removeQueries({ queryKey: queryKeys.course(id) });
    },
    onError: (err) => setDeleteError(errorMessage(err)),
  });

  function handleDelete(upload: Curriculum, event: React.MouseEvent) {
    event.stopPropagation();
    const warning = upload.hasLesson
      ? `Delete "${upload.title}"? Its personalized course and progress will be deleted too.`
      : `Delete "${upload.title}"?`;
    if (!window.confirm(warning)) return;
    setDeleteError(null);
    deleteMutation.mutate(upload._id);
  }

  function goToDetail(upload: Curriculum) {
    // The detail page loads its own data, so it also works after a refresh.
    queryClient.setQueryData(queryKeys.upload(upload._id), upload);
    navigate(`/curriculum/${upload._id}`);
  }

  if (uploadsQuery.isPending) {
    return (
      <div className={styles.page}>
        <AppHeader />
        <PageLoading label="Loading your uploads…" />
      </div>
    );
  }

  if (uploadsQuery.isError) {
    return (
      <div className={styles.page}>
        <AppHeader />
        <PageError message={errorMessage(uploadsQuery.error)} onRetry={() => uploadsQuery.refetch()} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <AppHeader />

      <div className={styles.content}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{activeChild ? `${activeChild.name}'s lessons` : 'Uploads'}</h1>

          {uploads.length > 0 && (
            <div className={styles.searchWrap}>
              <span className={styles.searchIcon}>
                <SearchIcon />
              </span>
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search uploads..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
          )}
        </div>

        <div className={styles.actionsRow}>
          {uploads.length > 0 && (
            <div className={styles.viewToggle}>
              <button
                type="button"
                className={viewMode === 'table' ? styles.viewButtonActive : styles.viewButton}
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                aria-pressed={viewMode === 'table'}
              >
                <TableIcon />
              </button>
              <span className={styles.viewDivider} />
              <button
                type="button"
                className={viewMode === 'card' ? styles.viewButtonActive : styles.viewButton}
                onClick={() => setViewMode('card')}
                aria-label="Card view"
                aria-pressed={viewMode === 'card'}
              >
                <CardIcon />
              </button>
            </div>
          )}

          <div className={styles.actionsRight}>
            {user?.role === 'student' && (
              <button type="button" className={styles.joinClassLink} onClick={() => navigate('/join-class')}>
                Join a Class
              </button>
            )}

            <button type="button" className={styles.uploadLink} onClick={() => navigate(uploadPath)}>
              Upload PDF
              <PlusIcon />
            </button>
          </div>
        </div>

        {deleteError && <p className={styles.noResults}>{deleteError}</p>}

        {uploads.length === 0 ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
            </span>
            <h2 className={styles.emptyTitle}>No uploads yet</h2>
            <p className={styles.emptySubtitle}>
              Upload a PDF or Word document to turn it into a personalized lesson.
            </p>
            <button type="button" className={styles.uploadButton} onClick={() => navigate(uploadPath)}>
              Upload PDF
            </button>
          </div>
        ) : (
          <>
            {filteredUploads.length === 0 ? (
              <p className={styles.noResults}>No uploads match "{searchQuery}".</p>
            ) : viewMode === 'table' ? (
              <div className={styles.tableScroll}>
                <div className={styles.table}>
                  <div className={styles.tableHead}>
                    <span>Document</span>
                    <span>Date Uploaded</span>
                    <span />
                  </div>

                  {filteredUploads.map((upload) => (
                    <div
                      key={upload._id}
                      className={styles.row}
                      onClick={() => goToDetail(upload)}
                    >
                      <div>
                        <div className={styles.docTitleRow}>
                          <p className={styles.docTitle}>{upload.title}</p>
                          <StatusBadge hasLesson={upload.hasLesson} />
                        </div>
                        <p className={styles.docDescription}>{upload.description}</p>
                      </div>
                      <DateOrAssignedTag upload={upload} dateClassName={styles.date} />
                      {canDelete(upload) ? (
                        <button
                          type="button"
                          className={styles.deleteButton}
                          aria-label={`Delete ${upload.title}`}
                          onClick={(event) => handleDelete(upload, event)}
                          disabled={deleteMutation.isPending}
                        >
                          <TrashIcon />
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className={styles.cardGrid}>
                {filteredUploads.map((upload) => (
                  <div
                    key={upload._id}
                    className={styles.card}
                    onClick={() => goToDetail(upload)}
                  >
                    <div className={styles.cardHead}>
                      <p className={styles.docTitle}>{upload.title}</p>
                      {canDelete(upload) ? (
                        <button
                          type="button"
                          className={styles.deleteButton}
                          aria-label={`Delete ${upload.title}`}
                          onClick={(event) => handleDelete(upload, event)}
                          disabled={deleteMutation.isPending}
                        >
                          <TrashIcon />
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                    <StatusBadge hasLesson={upload.hasLesson} />
                    <p className={styles.cardDescription}>{upload.description}</p>
                    <DateOrAssignedTag upload={upload} dateClassName={styles.cardDate} />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
