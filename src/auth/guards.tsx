import { Navigate, Outlet, useLocation } from 'react-router';
import { homeFor, useAuth } from './context';
import { PageLoading } from '../components/PageState';
import type { UserRole } from '../types/user';

// Logged-in pages. Sends signed-out visitors to Log In and remembers where
// they were going; sends the wrong role to their own home page.
export function RequireAuth({ roles }: { roles?: UserRole[] }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoading />;
  if (status === 'signedOut' || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

// Sign up / log in / verify pages: a signed-in user goes straight home.
export function GuestOnly() {
  const { status, user } = useAuth();
  if (status === 'loading') return <PageLoading />;
  if (status === 'signedIn') return <Navigate to={homeFor(user?.role)} replace />;
  return <Outlet />;
}

export function HomeRedirect() {
  const { status, user } = useAuth();
  if (status === 'loading') return <PageLoading />;
  return <Navigate to={status === 'signedIn' ? homeFor(user?.role) : '/signup'} replace />;
}
