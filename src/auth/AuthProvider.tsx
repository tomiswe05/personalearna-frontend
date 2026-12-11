import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SESSION_EXPIRED_EVENT, tokens } from '../api/client';
import { authApi } from '../api/endpoints';
import type { AuthResponse, User } from '../types/user';
import { AuthContext, type AuthStatus } from './context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() => (tokens.get() ? 'loading' : 'signedOut'));

  const clearSession = useCallback(() => {
    tokens.clear();
    setUser(null);
    setStatus('signedOut');
    queryClient.clear(); // never show the previous user's data to the next one
  }, [queryClient]);

  // On first load, turn stored tokens back into a user (refreshing them if needed).
  useEffect(() => {
    if (!tokens.get()) return;
    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('signedIn');
      })
      .catch(() => {
        if (!cancelled) clearSession();
      });
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // The refresh token was rejected, or another tab logged out.
  useEffect(() => {
    function onExpired() {
      clearSession();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === tokens.key && !event.newValue) clearSession();
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener('storage', onStorage);
    };
  }, [clearSession]);

  const signIn = useCallback(
    (auth: AuthResponse) => {
      queryClient.clear();
      tokens.set(auth);
      setUser(auth.user);
      setStatus('signedIn');
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    const current = tokens.get();
    clearSession();
    if (current) {
      // Best effort: revoke the refresh token on the server too.
      await authApi.logout(current.refreshToken).catch(() => undefined);
    }
  }, [clearSession]);

  const value = useMemo(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
