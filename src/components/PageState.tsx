import type { ReactNode } from 'react';
import styles from './PageState.module.css';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <span className={styles.spinner} role="status" aria-label={label} />;
}

export function PageLoading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className={styles.center}>
      <Spinner label={label} />
      <p className={styles.text}>{label}</p>
    </div>
  );
}

interface PageErrorProps {
  message: string;
  onRetry?: () => void;
  action?: ReactNode;
}

export function PageError({ message, onRetry, action }: PageErrorProps) {
  return (
    <div className={styles.center}>
      <p className={styles.text}>{message}</p>
      <div className={styles.actions}>
        {onRetry && (
          <button type="button" className={styles.retry} onClick={onRetry}>
            Try again
          </button>
        )}
        {action}
      </div>
    </div>
  );
}
