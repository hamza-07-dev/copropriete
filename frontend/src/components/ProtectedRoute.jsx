import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Unauthorized from '../pages/Unauthorized';

/**
 * Unified auth + role guard for React Router v6.
 *
 * Usage:
 *   // Auth only
 *   <Route element={<ProtectedRoute />}>
 *     <Route path="/dashboard" element={<Dashboard />} />
 *   </Route>
 *
 *   // Auth + role restriction
 *   <Route element={<ProtectedRoute roles={['administrateur', 'syndic']} />}>
 *     <Route path="/admin" element={<AdminPanel />} />
 *   </Route>
 *
 * Accepted role values:
 *   administrateur | copropriétaire | locataire | prestataire | comptable
 *
 * Behaviour:
 *   - authLoading  → full-page spinner (token being verified server-side)
 *   - unauthenticated → redirect to /login, preserving the attempted URL in state.from
 *   - wrong role   → render the 403 page inline (URL stays, no redirect)
 *   - authorised   → render child routes via <Outlet />
 */
export default function ProtectedRoute({ roles = [] }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  // Show spinner only during the initial token verification on app load.
  // Post-login: flushSync in Login/Register guarantees user is committed
  // before navigate() fires, so authLoading is already false here.
  if (authLoading) return <LoadingScreen />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles.length > 0 && !roles.includes(user.role)) {
    return <Unauthorized />;
  }

  return <Outlet />;
}

function LoadingScreen() {
  return (
    <div style={styles.wrap}>
      <div style={styles.card}>
        <div style={styles.spinner} />
        <p style={styles.text}>Vérification de la session...</p>
      </div>
    </div>
  );
}

const styles = {
  wrap: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f9fafb',
    fontFamily: "'Segoe UI', system-ui, sans-serif",
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
    background: '#fff',
    borderRadius: 16,
    padding: '40px 48px',
    boxShadow: '0 4px 24px rgba(0,0,0,.08)',
  },
  spinner: {
    width: 40,
    height: 40,
    border: '4px solid #e5e7eb',
    borderTopColor: '#2d6a9f',
    borderRadius: '50%',
    animation: 'spin .7s linear infinite',
  },
  text: {
    margin: 0,
    fontSize: 15,
    color: '#6b7280',
    fontWeight: 500,
  },
};
