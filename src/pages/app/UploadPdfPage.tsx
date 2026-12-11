import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage, toApiError } from '../../api/client';
import { curriculumApi, parentApi, queryKeys, teacherApi } from '../../api/endpoints';
import { AppHeader } from '../../components/AppHeader';
import { ArrowLeftIcon, UploadCloudIcon, XIcon, CheckIcon } from '../../components/icons';
import styles from './UploadPdfPage.module.css';

type Status = 'idle' | 'selected' | 'uploading';
type Phase = 'details' | 'assign';
type Variant = 'student' | 'teacher' | 'parent';

const MAX_FILE_SIZE = 25 * 1_000_000; // matches the server's MAX_UPLOAD_MB (25, in decimal MB)

// The server checks the real file type from its content; this is just a quick
// first check so the learner hears about a wrong file straight away.
const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.doc'];
const ACCEPT_ATTRIBUTE =
  '.pdf,.docx,.doc,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';


interface UploadPdfPageProps {
  // 'teacher' adds the "Assign to" step after Title/Description (a Teacher
  // has many linked students to pick from). 'parent' skips that step
  // entirely — a Parent's upload is always implicitly for the one child
  // whose route this was reached from. Everything else — the dropzone,
  // file validation, upload progress — is identical across all three.
  variant?: Variant;
}

function hasAcceptedExtension(name: string) {
  const lower = name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function titleFromFileName(name: string) {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 200);
}

export function UploadPdfPage({ variant = 'student' }: UploadPdfPageProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { id: childId } = useParams<{ id: string }>();
  const location = useLocation();
  const childQuery = useQuery({
    queryKey: queryKeys.child(childId ?? ''),
    queryFn: () => parentApi.child(childId!),
    enabled: variant === 'parent' && Boolean(childId),
  });
  const childName =
    childQuery.data?.name ?? (location.state as { childName?: string } | null)?.childName ?? 'your child';
  const rosterQuery = useQuery({
    queryKey: queryKeys.roster,
    queryFn: teacherApi.students,
    enabled: variant === 'teacher',
  });
  const roster = rosterQuery.data ?? [];

  const backTarget =
    variant === 'teacher' ? '/teacher' : variant === 'parent' ? `/parent/children/${childId}` : '/uploads';

  const [status, setStatus] = useState<Status>('idle');
  const [phase, setPhase] = useState<Phase>('details');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  // Everyone in the class is ticked by default; we track who was unticked.
  const [unselectedStudentIds, setUnselectedStudentIds] = useState<Set<string>>(() => new Set());
  const selectedStudentIds = roster
    .map((student) => student.studentId)
    .filter((studentId) => !unselectedStudentIds.has(studentId));

  // Leaving the page mid-upload cancels it.
  useEffect(() => () => abortRef.current?.abort(), []);

  function handleFile(selected: File) {
    if (!hasAcceptedExtension(selected.name)) {
      setFileError('Only PDF and Word (.docx, .doc) files are supported.');
      return;
    }

    if (selected.size > MAX_FILE_SIZE) {
      setFileError('File is too large — max 25MB.');
      return;
    }

    setFileError(null);
    setSubmitError(null);
    setFile(selected);
    setTitle((current) => current || titleFromFileName(selected.name));
    setStatus('selected');
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (selected) handleFile(selected);
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) handleFile(dropped);
  }

  function handleCancelUpload() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus('selected');
    setProgress(0);
  }

  function handleChangeFile() {
    setStatus('idle');
    setPhase('details');
    setFile(null);
    setProgress(0);
    setSubmitError(null);
  }

  function toggleStudent(studentId: string) {
    setUnselectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  async function upload() {
    if (!file) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setSubmitError(null);
    setProgress(0);
    setStatus('uploading');

    try {
      const created = await curriculumApi.create(
        {
          title: title.trim(),
          description: description.trim(),
          file,
          assignedTo: variant === 'teacher' ? selectedStudentIds : undefined,
          childId: variant === 'parent' ? childId : undefined,
        },
        setProgress,
        controller.signal,
      );
      abortRef.current = null;
      queryClient.setQueryData(queryKeys.upload(created._id), created);
      await queryClient.invalidateQueries({ queryKey: queryKeys.uploads });
      if (variant === 'teacher') await queryClient.invalidateQueries({ queryKey: queryKeys.roster });
      if (variant === 'parent' && childId) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.child(childId) });
        await queryClient.invalidateQueries({ queryKey: queryKeys.children });
      }
      navigate(variant === 'student' ? `/curriculum/${created._id}` : backTarget);
    } catch (err) {
      abortRef.current = null;
      const apiError = toApiError(err);
      if (apiError.code === 'CANCELED') return;
      setSubmitError(apiError.message);
      setStatus('selected');
      setPhase('details');
    }
  }

  function handleDetailsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (variant === 'teacher') {
      setPhase('assign');
      return;
    }
    void upload();
  }

  function handleAssignSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void upload();
  }

  return (
    <div className={styles.page}>
      <AppHeader />

      <div className={styles.backRow}>
        <button type="button" className={styles.backLink} onClick={() => navigate(backTarget)}>
          <ArrowLeftIcon size={14} />
          Back
        </button>
      </div>

      <div className={styles.content}>
        <h1 className={styles.title}>{variant === 'student' ? 'Upload a PDF' : 'Upload Material'}</h1>
        <p className={styles.subtitle}>
          {variant === 'teacher' && 'Upload material and assign it to your students.'}
          {variant === 'parent' && `Upload material for ${childName}.`}
          {variant === 'student' && "Upload your own material and we'll turn it into a personalized lesson."}
        </p>

        {status === 'idle' && (
          <>
            <div
              className={dragActive ? `${styles.dropzone} ${styles.dropzoneActive}` : styles.dropzone}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
            >
              <span className={styles.dropzoneIcon}>
                <UploadCloudIcon />
              </span>
              <p className={styles.dropzoneTitle}>Browse a PDF or Word file</p>
              <p className={styles.dropzoneHint}>PDF, .docx or .doc, max 25MB</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              className={styles.fileInput}
              onChange={handleInputChange}
            />
            {fileError && <p className={styles.fileError}>{fileError}</p>}
          </>
        )}

        {status === 'uploading' && file && (
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <p className={styles.fileName}>Uploading {file.name}...</p>
              <button
                type="button"
                className={styles.cancelButton}
                aria-label="Cancel upload"
                onClick={handleCancelUpload}
              >
                <XIcon />
              </button>
            </div>
            <p className={styles.progressMeta}>
              {progress < 100 ? `${progress}%` : 'Reading your document…'}
            </p>
            <div className={styles.progressTrack}>
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {status === 'selected' && file && (
          <>
            <div className={styles.successCard}>
              <span className={styles.successIcon}>
                <CheckIcon />
              </span>
              <div className={styles.successInfo}>
                <p className={styles.successLabel}>Ready to upload</p>
                <p className={styles.fileName}>{file.name}</p>
              </div>
              <button type="button" className={styles.cancelButton} aria-label="Remove file" onClick={handleChangeFile}>
                <XIcon />
              </button>
            </div>

            {submitError && <p className={styles.fileError}>{submitError}</p>}

            {phase === 'details' && (
              <form className={styles.form} onSubmit={handleDetailsSubmit}>
                <div className={styles.field}>
                  <label htmlFor="title" className={styles.label}>
                    Title
                  </label>
                  <input
                    id="title"
                    className={styles.input}
                    placeholder="Intro to Biology"
                    value={title}
                    maxLength={200}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="description" className={styles.label}>
                    Description
                  </label>
                  <textarea
                    id="description"
                    className={styles.textarea}
                    placeholder="A short summary of what this curriculum covers."
                    value={description}
                    maxLength={2000}
                    onChange={(event) => setDescription(event.target.value)}
                    required
                  />
                </div>

                <button type="submit" className={styles.submit} disabled={!title.trim()}>
                  {variant === 'teacher' ? 'Continue' : 'Create Curriculum'}
                </button>
              </form>
            )}

            {phase === 'assign' && (
              <form className={styles.form} onSubmit={handleAssignSubmit}>
                <div className={styles.field}>
                  <span className={styles.label}>Assign to</span>
                  {rosterQuery.isPending ? (
                    <p className={styles.hint}>Loading your class…</p>
                  ) : rosterQuery.isError ? (
                    <p className={styles.fileError}>{errorMessage(rosterQuery.error)}</p>
                  ) : roster.length === 0 ? (
                    <p className={styles.hint}>
                      No students have joined yet. Share your class code from Invite Students; you can
                      still upload now.
                    </p>
                  ) : (
                    <div className={styles.studentList}>
                      {roster.map((student) => (
                        <label key={student.studentId} className={styles.studentRow}>
                          <input
                            type="checkbox"
                            checked={!unselectedStudentIds.has(student.studentId)}
                            onChange={() => toggleStudent(student.studentId)}
                          />
                          {student.name}
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {submitError && <p className={styles.fileError}>{submitError}</p>}

                <button
                  type="submit"
                  className={styles.submit}
                  disabled={rosterQuery.isPending || (roster.length > 0 && selectedStudentIds.length === 0)}
                >
                  {roster.length === 0 ? 'Create Curriculum' : 'Assign & Create Curriculum'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
