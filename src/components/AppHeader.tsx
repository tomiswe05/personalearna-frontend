import { useNavigate } from 'react-router';
import { homeFor, useAuth } from '../auth/context';
import styles from './AppHeader.module.css';

// The top bar on logged-in pages: brand (links home), who's signed in, Log out.
export function AppHeader({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <header className={className ? `${styles.header} ${className}` : styles.header}>
      <button type="button" className={styles.brand} onClick={() => navigate(homeFor(user?.role))}>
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
  );
}
