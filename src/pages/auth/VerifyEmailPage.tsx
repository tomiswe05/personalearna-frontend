import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { errorMessage, toApiError } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { useAuth } from '../../auth/context';
import styles from './VerifyEmailPage.module.css';

const CODE_LENGTH = 6;

export function VerifyEmailPage() {
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { signIn } = useAuth();
  // Sign Up and Log In pass the email in the URL (?email=), so a refresh keeps it.
  const emailFromLink = searchParams.get('email') ?? '';
  const [email, setEmail] = useState(emailFromLink);
  const [notice, setNotice] = useState<string | null>(
    (location.state as { notice?: string } | null)?.notice ?? null,
  );
  const [submitting, setSubmitting] = useState(false);
  // Seconds until "Resend code" works again (the server's cooldown is 60 s).
  const [cooldown, setCooldown] = useState(0);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Updates just one box's digit in the `digits` array, keeping the other 5 untouched.
  function setDigit(index: number, value: string) {
    setDigits((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }

  // Runs every time a user types into one box. Strips non-digits, keeps only
  // the last character typed (so overtyping a filled box replaces it, not
  // appends), and auto-focuses the next box so typing feels continuous.
  function handleChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value.replace(/\D/g, '');

    if (!value) {
      setDigit(index, '');
      return;
    }

    setDigit(index, value[value.length - 1]);

    if (index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  // Backspace on an already-empty box jumps focus back to the previous box
  // and clears it too — matches how OTP inputs normally behave elsewhere.
  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
      setDigit(index - 1, '');
    }
  }

  // Lets a user paste a full 6-digit code anywhere in the row instead of
  // typing each digit — spreads the pasted digits across all 6 boxes at once.
  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (!pasted) return;

    event.preventDefault();
    setDigits(Array.from({ length: CODE_LENGTH }, (_, i) => pasted[i] ?? ''));
    inputRefs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus();
  }

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  // Combines the 6 boxes back into one code string, checks it's a full
  // 6-digit number, and (once wired up) sends it to the backend to verify.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const code = digits.join('');

    if (!email) {
      setError('Enter the email you signed up with.');
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code we sent to your email.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      // Success logs the user in; the router then sends them to their home page.
      signIn(await authApi.verifyEmail({ email, code }));
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
      setDigits(Array(CODE_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    }
  }

  // Asks for a new code, then waits out the server's cooldown before allowing another.
  async function handleResend() {
    if (!email) {
      setError('Enter the email you signed up with.');
      return;
    }
    setError(null);
    try {
      const result = await authApi.resendCode(email);
      setNotice('A new code is on its way. Check your inbox.');
      setCooldown(result.retryAfterSeconds);
    } catch (err) {
      const apiError = toApiError(err);
      setError(apiError.message);
      if (apiError.status === 429) setCooldown(60);
    }
  }

  return (
    <div className={styles.page}>
      <p className={styles.brand}>PersonaLearn</p>
      <div className={styles.card}>
        <h1 className={styles.title}>Verify your email</h1>
        <p className={styles.subtitle}>
          Enter the 6-digit code we sent to your email to activate your account.
        </p>

        <form className={styles.form} onSubmit={handleSubmit}>
          {emailFromLink ? (
            <p className={styles.sentTo}>
              Sent to <strong>{emailFromLink}</strong>
            </p>
          ) : (
            <input
              type="email"
              className={styles.emailInput}
              placeholder="name@youremail.com"
              aria-label="Email"
              value={email}
              onChange={(event) => setEmail(event.target.value.trim())}
              required
            />
          )}

          <div className={styles.codeRow}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                className={styles.codeBox}
                value={digit}
                onChange={(event) => handleChange(index, event)}
                onKeyDown={(event) => handleKeyDown(index, event)}
                onPaste={handlePaste}
                aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
              />
            ))}
          </div>

          {notice && !error && <p className={styles.notice}>{notice}</p>}
          {error && <p className={styles.error}>{error}</p>}

          <button type="submit" className={styles.submit} disabled={submitting}>
            {submitting ? 'Verifying…' : 'Verify Email'}
          </button>
        </form>

        <div className={styles.divider}>Didn't receive it?</div>

        <p className={styles.footer}>
          <button
            type="button"
            className={styles.resend}
            onClick={handleResend}
            disabled={cooldown > 0}
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </p>
      </div>
    </div>
  );
}
