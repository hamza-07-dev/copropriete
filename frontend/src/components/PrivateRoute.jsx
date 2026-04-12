import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Wraps private routes.
 * - While the token is being verified with the server → show a full-page spinner.
 * - Unauthenticated → redirect to /login and remember the attempted URL
 *   so the user lands back on it after a successful login.
 * - Authenticated → render the child route.
 */
export default function PrivateRoute() {
  const { user, authLoading, isEmailVerified } = useAuth();
  const location = useLocation();

  // Show spinner only during the initial token verification on app load.
  // Post-login: flushSync in Login/Register guarantees user is committed
  // before navigate() fires, so authLoading is already false here.
  if (authLoading) return <AuthLoadingScreen />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isEmailVerified) {
    return (
      <Navigate
        to="/verify-email"
        state={{
          email: user.email,
          from: location,
          message: "Votre adresse email n'est pas encore vérifiée.",
        }}
        replace
      />
    );
  }

  return <Outlet />;
}

function AuthLoadingScreen() {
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
