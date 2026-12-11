import { createContext, useContext } from 'react';
import type { AuthResponse, User, UserRole } from '../types/user';

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

export interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  // Store the tokens from login / verify-email and mark the user signed in.
  signIn: (auth: AuthResponse) => void;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

// Where each role lands after logging in.
export function homeFor(role: UserRole | undefined): string {
  switch (role) {
    case 'teacher':
      return '/teacher';
    case 'parent':
      return '/parent';
    default:
      return '/uploads';
  }
}
