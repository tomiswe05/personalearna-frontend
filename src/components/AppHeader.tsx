import { useNavigate } from 'react-router';
import { homeFor, useAuth } from '../auth/context';
import styles from './AppHeader.module.css';

// The top bar on logged-in pages: brand (links home), who's signed in, Log out.
// In child mode it also shows whose lessons these are, with a way back.
export function AppHeader({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { user, signOut, activeChild, exitChildMode } = useAuth();

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  function handleExitChildMode() {
    const childId = activeChild?.childId;
    exitChildMode();
    navigate(childId ? `/parent/children/${childId}` : '/parent');
  }

  return (
    <>
      <header className={className ? `${styles.header} ${className}` : styles.header}>
        <button
          type="button"
          className={styles.brand}
          onClick={() => navigate(activeChild ? '/uploads' : homeFor(user?.role))}
        >
          PersonaLearn
        </button>
        {user && (
          <div className={styles.account}>
            <span className={styles.name}>{user.name}</span>
            <button type="button" className={styles.logout} onClick={handleLogout}>
              Log out
            </button>
          </div>
        )}
      </header>
      {activeChild && (
        <div className={styles.childBanner} role="status">
          <span>
            Learning as <strong>{activeChild.name}</strong>
          </span>
          <button type="button" className={styles.childExit} onClick={handleExitChildMode}>
            Back to parent view
          </button>
        </div>
      )}
    </>
  );
}
