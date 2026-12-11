import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { errorMessage, toApiError } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { homeFor, useAuth } from '../../auth/context';
import styles from './LoginPage.module.css';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();
  const locationState = location.state as { from?: string; notice?: string } | null;
  const [submitting, setSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [forgotPasswordMessage, setForgotPasswordMessage] = useState<string | null>(
    locationState?.notice ?? null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setForgotPasswordMessage(null);
    setSubmitting(true);
    try {
      const auth = await authApi.login({ email, password });
      signIn(auth);
      navigate(locationState?.from ?? homeFor(auth.user.role), { replace: true });
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.code === 'EMAIL_NOT_VERIFIED') {
        // Send a fresh code and go to Verify Email instead of showing an error.
        await authApi.resendCode(email).catch(() => undefined);
        navigate(`/verify-email?email=${encodeURIComponent(email)}`, {
          state: { notice: 'Please verify your email first. We sent you a new code.' },
        });
        return;
      }
      setError(apiError.message);
      setSubmitting(false);
    }
  }

  // Reuses whatever email is already typed into the form above — no
  // separate "enter your email" screen. Shows the same generic message
  // the backend returns either way, so it never reveals if the account exists.
  async function handleForgotPassword() {
    if (!email) {
      setError('Enter your email above first, then click "Forgot password?"');
      return;
    }

    setError(null);
    try {
      await authApi.forgotPassword(email);
      setForgotPasswordMessage(
        `If an account exists for ${email}, we've sent a password reset link.`,
      );
    } catch (err) {
      setForgotPasswordMessage(null);
      setError(errorMessage(err));
    }
  }

  return (
    <div className={styles.page}>
      <p className={styles.brand}>PersonaLearn</p>
      <div className={styles.card}>
        <h1 className={styles.title}>Welcome back</h1>
        <p className={styles.subtitle}>Log in to pick up where you left off.</p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              Email
            </label>
            <input
              id="email"
              type="email"
              className={styles.input}
              placeholder="name@youremail.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="password" className={styles.label}>
                Password
              </label>
              <button type="button" className={styles.forgot} onClick={handleForgotPassword}>
                Forgot password?
              </button>
            </div>
            <input
              id="password"
              type="password"
              className={styles.input}
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {forgotPasswordMessage && <p className={styles.success}>{forgotPasswordMessage}</p>}
          {error && <p className={styles.error}>{error}</p>}

          <button type="submit" className={styles.submit} disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log In'}
          </button>
        </form>

        <p className={styles.switchLink}>
          New to PersonaLearn? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
