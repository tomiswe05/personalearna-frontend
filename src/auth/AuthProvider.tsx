import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SESSION_EXPIRED_EVENT, tokens } from '../api/client';
import { authApi } from '../api/endpoints';
import type { AuthResponse, User } from '../types/user';
import { AuthContext, type AuthStatus } from './context';
import { childMode, type ActiveChild } from './childMode';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() => (tokens.get() ? 'loading' : 'signedOut'));
  const [activeChild, setActiveChild] = useState<ActiveChild | null>(() => childMode.get());

  const clearSession = useCallback(() => {
    tokens.clear();
    childMode.clear();
    setActiveChild(null);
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
        if (me.role !== 'parent') {
          childMode.clear();
          setActiveChild(null);
        }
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
      childMode.clear();
      setActiveChild(null);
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

  // Switching between the parent and a child swaps every cached library/course.
  const enterChildMode = useCallback(
    (child: ActiveChild) => {
      childMode.set(child);
      setActiveChild(child);
      queryClient.clear();
    },
    [queryClient],
  );

  const exitChildMode = useCallback(() => {
    childMode.clear();
    setActiveChild(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(
    () => ({ status, user, signIn, signOut, activeChild, enterChildMode, exitChildMode }),
    [status, user, signIn, signOut, activeChild, enterChildMode, exitChildMode],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
