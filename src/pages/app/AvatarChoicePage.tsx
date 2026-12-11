import { useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, videoApi } from '../../api/endpoints';
import { ArrowLeftIcon } from '../../components/icons';
import { UploadIllustration } from '../../components/UploadIllustration';
import { mediaUrl } from './useVideo';
import styles from './AvatarChoicePage.module.css';

// Shown after personalizing with Video or Mixed: who will teach the lessons?
export function AvatarChoicePage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const avatarsQuery = useQuery({ queryKey: queryKeys.avatars, queryFn: videoApi.avatars });
  const teasers = (avatarsQuery.data?.library ?? [])
    .filter((a) => a.previewImageUrl)
    .slice(0, 3);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.brand}>PersonaLearn</span>
      </header>

      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate(`/curriculum/${id}`)}>
          <ArrowLeftIcon size={14} />
          Back to course
        </button>
      </div>

      <div className={styles.content}>
        <h1 className={styles.title}>Choose your avatar</h1>
        <p className={styles.subtitle}>
          Pick who teaches you — upload a photo of someone you choose, or pick a character from our library.
        </p>

        <div className={styles.splitRow}>
          <button
            type="button"
            className={styles.panel}
            onClick={() => navigate(`/curriculum/${id}/avatar/upload`)}
          >
            <UploadIllustration size={160} />
            <h2 className={styles.panelTitle}>Upload a photo</h2>
            <p className={styles.panelSubtitle}>
              Use a photo of anyone you'd like to be taught by.
            </p>
            <span className={styles.panelCta}>Upload Photo</span>
          </button>

          <div className={styles.dividerWrap}>
            <div className={styles.divider} />
          </div>

          <button
            type="button"
            className={styles.panel}
            onClick={() => navigate(`/curriculum/${id}/avatar/library`)}
          >
            <div className={styles.avatarStack}>
              {teasers.map((avatar) => (
                <img key={avatar.id} src={mediaUrl(avatar.previewImageUrl)} alt="" className={styles.stackedAvatar} />
              ))}
            </div>
            <h2 className={styles.panelTitle}>Pick a character</h2>
            <p className={styles.panelSubtitle}>
              Choose from our library of ready-to-use avatars.
            </p>
            <span className={styles.panelCta}>Browse Characters</span>
          </button>
        </div>

        <p className={styles.skipRow}>
          <button type="button" className={styles.skipLink} onClick={() => navigate(`/curriculum/${id}`)}>
            Skip for now
          </button>{' '}
          — your lessons are ready to read, and you can add an avatar from the course page later.
        </p>
      </div>
    </div>
  );
}
