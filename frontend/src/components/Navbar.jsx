import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { logout as authLogout } from '../services/authService';
import UserAvatar from './UserAvatar';

// ── Route → page title map ────────────────────────────────────────────────────
const PAGE_TITLES = {
  '/dashboard':              'Tableau de bord',
  '/incidents':              'Incidents',
  '/messages':               'Messages',
  '/paiements':              'Paiements',
  '/annonces':               'Annonces',
  '/notifications':          'Notifications',
  '/immeubles':              'Immeubles',
  '/lots':                   'Lots',
  '/charges':                'Charges',
  '/budgets':                'Budgets',
  '/depenses':               'Dépenses',
  '/documents':              'Documents',
  '/locataires':             'Locataires',
  '/proprietaires':          'Propriétaires',
  '/locations':              'Locations',
  '/users':                  'Utilisateurs',
  '/roles':                  'Rôles',
  '/profile':                'Mon profil',
  '/admin/verifications':    'Vérification des comptes',
};

// ── Role badge config ─────────────────────────────────────────────────────────
const ROLE_CONFIG = {
  admin:          { label: 'Administrateur', bg: '#fef2f2', color: '#dc2626', border: '#fecaca' },
  syndic:         { label: 'Syndic',         bg: '#f5f3ff', color: '#7c3aed', border: '#ddd6fe' },
  proprietaire:   { label: 'Copropriétaire', bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' },
  'copropriétaire': { label: 'Copropriétaire', bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' },
  locataire:      { label: 'Locataire',      bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0' },
  prestataire:    { label: 'Prestataire',    bg: '#fff7ed', color: '#ea580c', border: '#fed7aa' },
  comptable:      { label: 'Comptable',      bg: '#ecfeff', color: '#0891b2', border: '#a5f3fc' },
};

// ── Navbar ────────────────────────────────────────────────────────────────────
export default function Navbar() {
  const { user, clearAuth } = useAuth();
  const location  = useLocation();
  const navigate  = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  // Derive page title from current path prefix
  const pageTitle = Object.entries(PAGE_TITLES).find(([path]) =>
    location.pathname === path || location.pathname.startsWith(path + '/')
  )?.[1] ?? 'CoproGest';

  const role     = ROLE_CONFIG[user?.role];
  const initials = user?.name
    ? user.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authLogout(); // revoke Sanctum token server-side
    } finally {
      clearAuth();
      navigate('/login', { replace: true });
    }
  };

  return (
    <header style={s.navbar}>
      {/* Page title */}
      <h1 style={s.title}>{pageTitle}</h1>

      {/* Right section */}
      <div style={s.right}>
        {/* Role badge */}
        {role && (
          <span style={{ ...s.roleBadge, background: role.bg, color: role.color, border: `1px solid ${role.border}` }}>
            {role.label}
          </span>
        )}

        {/* User identity display */}
        <div style={s.userBlock}>
          <UserAvatar photoUrl={user?.profile_photo_url} name={user?.name} size={34} />
          <div style={s.userText}>
            <div style={s.userName}>{user?.name ?? '—'}</div>
            <div style={s.userEmail}>{user?.email ?? ''}</div>
          </div>
        </div>

        {/* Separator */}
        <div style={s.sep} />

        {/* Logout */}
        <button style={s.logoutBtn} onClick={handleLogout} disabled={loggingOut}>
          {loggingOut ? (
            <span style={s.spinner} />
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          )}
          {loggingOut ? 'Déconnexion…' : 'Déconnexion'}
        </button>
      </div>
    </header>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = {
  navbar: {
    height: 64,
    minHeight: 64,
    background: '#fff',
    borderBottom: '1px solid #e5e7eb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 24px',
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    position: 'sticky',
    top: 0,
    zIndex: 10,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  title: {
    margin: 0,
    fontSize: 17,
    fontWeight: 600,
    color: '#111827',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  roleBadge: {
    fontSize: 12,
    fontWeight: 600,
    padding: '3px 10px',
    borderRadius: 20,
    whiteSpace: 'nowrap',
  },
  userBlock: {
    display:    'flex',
    alignItems: 'center',
    gap:        9,
    padding:    '4px 8px',
  },
  userText: {
    lineHeight: 1.3,
    textAlign:  'left',
  },
  userName: {
    fontSize: 13,
    fontWeight: 600,
    color: '#111827',
    whiteSpace: 'nowrap',
  },
  userEmail: {
    fontSize: 11,
    color: '#6b7280',
    whiteSpace: 'nowrap',
  },
  sep: {
    width: 1,
    height: 28,
    background: '#e5e7eb',
  },
  logoutBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '7px 12px',
    background: 'transparent',
    border: '1.5px solid #e5e7eb',
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 500,
    color: '#374151',
    cursor: 'pointer',
    transition: 'border-color .15s, background .15s',
    whiteSpace: 'nowrap',
  },
  spinner: {
    width: 14,
    height: 14,
    border: '2px solid #d1d5db',
    borderTopColor: '#374151',
    borderRadius: '50%',
    display: 'inline-block',
    animation: 'spin .6s linear infinite',
  },
};
