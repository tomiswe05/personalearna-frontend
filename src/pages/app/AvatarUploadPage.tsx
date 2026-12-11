import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '../../api/client';
import { learningApi, queryKeys, videoApi } from '../../api/endpoints';
import { ArrowLeftIcon } from '../../components/icons';
import { useChooseAvatar } from './useVideo';
import styles from './AvatarUploadPage.module.css';

const MAX_PHOTO_MB = 10;
const PHOTO_TYPES = ['image/png', 'image/jpeg'];

// Upload a photo to be taught by. The server stores the consent with a timestamp.
export function AvatarUploadPage() {
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [voiceId, setVoiceId] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const courseQuery = useQuery({ queryKey: queryKeys.course(id), queryFn: () => learningApi.course(id) });
  const voicesQuery = useQuery({ queryKey: queryKeys.voices, queryFn: videoApi.voices });
  const ucId = courseQuery.data?._id ?? '';
  const choose = useChooseAvatar(id, ucId);

  // Free the preview when it's replaced or the page closes.
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const create = useMutation({
    mutationFn: () =>
      videoApi.createAvatar({ name: name.trim(), photo: photo!, consent, voiceId: voiceId || undefined }),
    onSuccess: async (avatar) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.avatars });
      try {
        await choose.mutateAsync({ avatarId: avatar.id, voiceId: voiceId || undefined });
        navigate(`/curriculum/${id}`, { replace: true });
      } catch (err) {
        // The avatar is saved; it can be picked from the library later.
        setError(`Your avatar was saved, but we couldn't start the videos: ${errorMessage(err)}`);
      }
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const busy = create.isPending || choose.isPending;

  function handleFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setError('Choose a JPEG or PNG photo.');
      return;
    }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setError(`That photo is too big. The limit is ${MAX_PHOTO_MB} MB.`);
      return;
    }
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!name.trim()) return setError('Give your avatar a name.');
    if (!photo) return setError('Choose a photo.');
    if (!consent) return setError('Please confirm you have permission to use this photo.');
    if (!ucId) return setError("We couldn't load your course. Go back and try again.");
    create.mutate();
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

      <form className={styles.content} onSubmit={handleSubmit} noValidate>
        <h1 className={styles.title}>Upload a photo</h1>
        <p className={styles.subtitle}>
          A clear, front-facing photo works best: good light, one face, looking at the camera.
        </p>

        <div className={styles.photoRow}>
          <button
            type="button"
            className={styles.photoPicker}
            onClick={() => fileInput.current?.click()}
            aria-label={photo ? 'Change photo' : 'Choose photo'}
          >
            {previewUrl ? (
              <img src={previewUrl} alt="Your chosen photo" className={styles.photoPreview} />
            ) : (
              <span className={styles.photoPlaceholder}>Choose photo</span>
            )}
          </button>
          <p className={styles.hint}>JPEG or PNG, up to {MAX_PHOTO_MB} MB.</p>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg"
            className={styles.hiddenInput}
            data-testid="avatar-photo"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>

        <label className={styles.field}>
          <span className={styles.label}>Name</span>
          <input
            className={styles.input}
            value={name}
            maxLength={60}
            placeholder="e.g. Grandma Ada"
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Voice</span>
          <select
            className={styles.input}
            value={voiceId}
            onChange={(e) => setVoiceId(e.target.value)}
            disabled={voicesQuery.isPending}
          >
            <option value="">Default voice</option>
            {(voicesQuery.data ?? []).map((voice) => (
              <option key={voice.id} value={voice.id}>
                {voice.name}
                {voice.language ? ` (${voice.language})` : ''}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.consent}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            I am the person in this photo, or I have their permission to use their likeness to make
            lesson videos.
          </span>
        </label>

        {error && (
          <p className={styles.errorText} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={styles.submit} disabled={busy}>
          {busy ? 'Saving…' : 'Use this photo'}
        </button>
      </form>
    </div>
  );
}
