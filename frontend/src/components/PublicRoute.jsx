import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Wraps public-only routes (login, register).
 * - While verifying the token → show nothing (avoid a flash to login).
 * - Already authenticated → redirect to the page the user originally tried
 *   to visit, or to / as a fallback.
 * - Not authenticated → render the public page normally.
 */
export default function PublicRoute() {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  // Don't render anything while the token check is in flight —
  // prevents a brief flash of the login page for logged-in users.
  if (authLoading) return null;

  if (user) {
    const destination = location.state?.from?.pathname ?? '/dashboard';
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
