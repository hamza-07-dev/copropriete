import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Restricts a group of routes to users that have one of the allowed roles.
 *
 * Usage in App.js:
 *   <Route element={<RoleRoute roles={['admin', 'syndic']} />}>
 *     <Route path="/users" element={<UserList />} />
 *   </Route>
 *
 * Users without the required role are redirected to /dashboard.
 */
export default function RoleRoute({ roles = [] }) {
  const { user, authLoading, hasRole } = useAuth();

  if (authLoading) return null;

  // PrivateRoute already handles the unauthenticated case,
  // but guard here too in case RoleRoute is used standalone.
  if (!user) return <Navigate to="/login" replace />;

  if (!hasRole(roles)) return <Navigate to="/dashboard" replace />;

  return <Outlet />;
}
