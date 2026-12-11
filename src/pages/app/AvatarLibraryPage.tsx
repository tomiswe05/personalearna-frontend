import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '../../api/client';
import { learningApi, queryKeys, videoApi } from '../../api/endpoints';
import { PageError, PageLoading } from '../../components/PageState';
import { ArrowLeftIcon, CheckIcon, SearchIcon } from '../../components/icons';
import type { Avatar } from '../../types/heygen';
import { mediaUrl, useChooseAvatar } from './useVideo';
import styles from './AvatarLibraryPage.module.css';

export function AvatarLibraryPage() {
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);

  const courseQuery = useQuery({ queryKey: queryKeys.course(id), queryFn: () => learningApi.course(id) });
  const avatarsQuery = useQuery({ queryKey: queryKeys.avatars, queryFn: videoApi.avatars });
  const ucId = courseQuery.data?._id ?? '';
  const choose = useChooseAvatar(id, ucId);
  const remove = useMutation({
    mutationFn: (avatarId: string) => videoApi.deleteAvatar(avatarId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.avatars }),
  });

  // The course's current avatar is selected until the user picks another.
  const selectedId = picked ?? courseQuery.data?.avatarConfig.avatarId ?? null;
  const all = useMemo(
    () => [...(avatarsQuery.data?.custom ?? []), ...(avatarsQuery.data?.library ?? [])],
    [avatarsQuery.data],
  );
  const filter = (list: Avatar[]) => {
    const q = query.trim().toLowerCase();
    return q ? list.filter((a) => a.name.toLowerCase().includes(q)) : list;
  };
  const custom = filter(avatarsQuery.data?.custom ?? []);
  const library = filter(avatarsQuery.data?.library ?? []);
  const selectedAvatar = all.find((a) => a.id === selectedId) ?? null;

  function handleContinue() {
    if (!selectedAvatar || !ucId || choose.isPending) return;
    choose.mutate(
      { avatarId: selectedAvatar.id },
      { onSuccess: () => navigate(`/curriculum/${id}`, { replace: true }) },
    );
  }

  function card(avatar: Avatar) {
    const isSelected = avatar.id === selectedId;
    return (
      <div key={avatar.id} className={styles.cardWrap}>
        <button
          type="button"
          className={`${styles.card} ${isSelected ? styles.cardSelected : ''}`}
          onClick={() => setPicked(avatar.id)}
          aria-pressed={isSelected}
        >
          <div className={styles.photoWrap}>
            {avatar.previewImageUrl ? (
              <img src={mediaUrl(avatar.previewImageUrl)} alt="" className={styles.photo} />
            ) : (
              <div className={styles.photo} />
            )}
            {isSelected && (
              <span className={styles.checkBadge}>
                <CheckIcon size={14} strokeWidth={3} />
              </span>
            )}
          </div>
          <span className={styles.name}>{avatar.name}</span>
        </button>
        {avatar.isCustom && (
          <button
            type="button"
            className={styles.removeLink}
            onClick={() => {
              if (window.confirm(`Delete the avatar "${avatar.name}" and its photo?`)) remove.mutate(avatar.id);
            }}
            disabled={remove.isPending}
            aria-label={`Delete ${avatar.name}`}
          >
            Delete
          </button>
        )}
      </div>
    );
  }

  function body() {
    if (avatarsQuery.isPending || courseQuery.isPending) return <PageLoading label="Loading avatars…" />;
    if (avatarsQuery.isError) {
      return <PageError message={errorMessage(avatarsQuery.error)} onRetry={() => avatarsQuery.refetch()} />;
    }
    if (courseQuery.isError) {
      return <PageError message={errorMessage(courseQuery.error)} onRetry={() => courseQuery.refetch()} />;
    }
    return (
      <>
        {custom.length > 0 && (
          <>
            <h2 className={styles.sectionTitle}>Your avatars</h2>
            <div className={styles.grid}>{custom.map(card)}</div>
            <h2 className={styles.sectionTitle}>Library</h2>
          </>
        )}
        <div className={styles.grid}>{library.map(card)}</div>
        {custom.length + library.length === 0 && (
          <p className={styles.emptyState}>
            {query ? `No avatars match "${query}".` : 'No avatars are available right now.'}
          </p>
        )}
        {remove.isError && <p className={styles.errorText}>{errorMessage(remove.error)}</p>}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.brand}>PersonaLearn</span>
      </header>

      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate(`/curriculum/${id}/avatar`)}>
          <ArrowLeftIcon size={14} />
          Back
        </button>
      </div>

      <div className={styles.content}>
        <h1 className={styles.title}>Pick a character</h1>
        <p className={styles.subtitle}>Choose from our library of ready-to-use avatars to teach your lesson.</p>

        <div className={styles.searchWrap}>
          <span className={styles.searchIcon}>
            <SearchIcon size={16} />
          </span>
          <input
            type="text"
            placeholder="Search avatars..."
            aria-label="Search avatars"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={styles.searchInput}
          />
        </div>

        {body()}
      </div>

      <div className={styles.continueBar}>
        <div className={styles.continueInner}>
          <div className={styles.continueInfo}>
            {choose.isError ? (
              <span className={styles.errorText}>{errorMessage(choose.error)}</span>
            ) : selectedAvatar ? (
              <>
                {selectedAvatar.previewImageUrl && (
                  <img src={mediaUrl(selectedAvatar.previewImageUrl)} alt="" className={styles.continueThumb} />
                )}
                <span className={styles.continueLabel}>{selectedAvatar.name} selected</span>
              </>
            ) : (
              <span className={styles.continueLabel}>Select a character to continue</span>
            )}
          </div>
          <button
            type="button"
            className={styles.continueButton}
            disabled={!selectedAvatar || !ucId || choose.isPending}
            onClick={handleContinue}
          >
            {choose.isPending ? 'Starting…' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}
