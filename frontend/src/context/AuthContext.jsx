import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

// Stored shape: { id, name, email, role, verification_status, verification_rejection_reason, profile_photo_url }

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  // Lazy initialiser: true ONLY when there is a stored token that needs
  // server-side verification.  With no token the value is false from the
  // very first render, so route guards never show a loading screen
  // unnecessarily — and, crucially, authLoading is never reset to true
  // after a successful login because the useEffect runs only on mount.
  const [authLoading, setAuthLoading] = useState(
    () => !!localStorage.getItem('auth_token')
  );

  useEffect(() => {
    const token = localStorage.getItem('auth_token');

    // No token → authLoading is already false (lazy init above).
    // Nothing to verify; bail out without touching state.
    if (!token) return;

    // Token found → verify it with the server and hydrate user state.
    api
      .get('/profile')
      .then(({ data }) => {
        const freshUser = data.user ?? data;
        localStorage.setItem('auth_user', JSON.stringify(freshUser));
        setUser(freshUser);
      })
      .catch(() => {
        // Token invalid or expired — wipe credentials.
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        setUser(null);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  // Internal helper used by login() and email verification.
  const syncAuth = (token, userData) => {
    localStorage.setItem('auth_token', token);
    localStorage.setItem('auth_user', JSON.stringify(userData));
    setUser(userData);
  };

  /** Re-fetch /profile and update stored user (e.g. after verification status change). */
  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/profile');
    const freshUser = data.user ?? data;
    localStorage.setItem('auth_user', JSON.stringify(freshUser));
    setUser(freshUser);
    return freshUser;
  }, []);

  /** Update specific fields in the stored user without a server round-trip. */
  const patchUser = useCallback((fields) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...fields };
      localStorage.setItem('auth_user', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/login', { email, password });
    syncAuth(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/register', payload);
    return data;
  };

  const verifyEmailCode = async ({ email, code }) => {
    const { data } = await api.post('/auth/verify-email-code', { email, code });
    if (data.token && data.user) {
      syncAuth(data.token, data.user);
    }
    return data;
  };

  const resendEmailCode = async (email) => {
    const { data } = await api.post('/auth/resend-email-code', { email });
    return data;
  };

  const clearAuth = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    setUser(null);
  };

  const logout = async () => {
    try {
      await api.post('/logout');
    } finally {
      clearAuth();
    }
  };

  // ── Role helpers ─────────────────────────────────────────────────────────────
  const isAuthenticated   = () => !!user;
  const isAdmin           = user?.role === 'admin';
  const isSyndic          = user?.role === 'syndic';
  const isComptable       = user?.role === 'comptable';
  const isPrestataire     = user?.role === 'prestataire';
  const isLocataire       = user?.role === 'locataire';
  const isProprietaire    = user?.role === 'proprietaire' || user?.role === 'copropriétaire';
  const isAdminOrSyndic   = isAdmin || isSyndic;
  const isResident        = isLocataire || isProprietaire;
  const canManageFinances = isAdmin || isComptable;
  const hasRole           = (roles) => Array.isArray(roles) && roles.includes(user?.role);

  // ── Verification helpers ─────────────────────────────────────────────────────
  /** Roles that are auto-trusted and never go through the verification flow. */
  const TRUSTED_ROLES = ['admin', 'syndic', 'comptable'];

  /** Whether the current user's role requires the verification workflow. */
  const needsVerification = user ? !TRUSTED_ROLES.includes(user.role) : false;

  /** Current verification status string (or null if not applicable). */
  const verificationStatus = needsVerification ? (user?.verification_status ?? 'guest') : 'verified';

  /** True when the user has full access (trusted role OR manually verified). */
  const isVerified = !needsVerification || verificationStatus === 'verified';
  const emailVerificationStatus = user?.email_verification_status ?? null;
  const isEmailVerified = user ? emailVerificationStatus === 'verified' || !!user.email_verified_at : false;

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        syncAuth,
        patchUser,
        refreshUser,
        clearAuth,
        login,
        register,
        verifyEmailCode,
        resendEmailCode,
        logout,
        isAuthenticated,
        isAdmin,
        isSyndic,
        isComptable,
        isPrestataire,
        isLocataire,
        isProprietaire,
        isAdminOrSyndic,
        isResident,
        canManageFinances,
        hasRole,
        // Verification
        needsVerification,
        verificationStatus,
        isVerified,
        emailVerificationStatus,
        isEmailVerified,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
