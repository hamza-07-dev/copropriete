import { useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import UserAvatar from './UserAvatar';

function Icon({ size = 16, children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      {children}
    </svg>
  );
}

const ICONS = {
  dashboard: <Icon><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></Icon>,
  incidents: <Icon><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></Icon>,
  messages: <Icon><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></Icon>,
  paiements: <Icon><rect x="1" y="4" width="22" height="16" rx="2" /><line x1="1" y1="10" x2="23" y2="10" /></Icon>,
  annonces: <Icon><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M19.07 4.93a10 10 0 010 14.14" /><path d="M15.54 8.46a5 5 0 010 7.07" /></Icon>,
  notifications: <Icon><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" /></Icon>,
  immeubles: <Icon><path d="M1 22h22" /><path d="M3 22V6l9-4 9 4v16" /><path d="M9 22V12h6v10" /></Icon>,
  lots: <Icon><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></Icon>,
  charges: <Icon><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 100 7h5a3.5 3.5 0 110 7H6" /></Icon>,
  budgets: <Icon><path d="M4 19V5a2 2 0 012-2h12a2 2 0 012 2v14" /><path d="M8 7h8" /><path d="M8 11h8" /><path d="M8 15h5" /></Icon>,
  depenses: <Icon><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></Icon>,
  documents: <Icon><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" /></Icon>,
  residents: <Icon><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" /></Icon>,
  users: <Icon><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" /></Icon>,
  tool: <Icon><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" /></Icon>,
};

const ROLE_LABELS = {
  admin:          'Administrateur',
  syndic:         'Syndic',
  proprietaire:   'Copropriétaire',
  'copropriétaire': 'Copropriétaire',
  locataire:      'Locataire',
  prestataire:    'Prestataire',
  comptable:      'Comptable',
};

function buildNavSections(role) {
  const item = (to, label, icon) => ({ to, label, icon });

  const DASHBOARD = item('/dashboard', 'Tableau de bord', 'dashboard');
  const INCIDENTS = item('/incidents', 'Incidents', 'incidents');
  const MESSAGES = item('/messages', 'Messages', 'messages');
  const PAIEMENTS = item('/paiements', 'Paiements', 'paiements');
  const ANNONCES = item('/annonces', 'Annonces', 'annonces');
  const NOTIFS = item('/notifications', 'Notifications', 'notifications');
  const DOCUMENTS = item('/documents', 'Documents', 'documents');
  const CHARGES = item('/charges', 'Charges', 'charges');
  const BUDGETS = item('/budgets', 'Budgets', 'budgets');
  const DEPENSES = item('/depenses', 'Depenses', 'depenses');
  const RESIDENTS = item('/residents', 'Residents', 'residents');

  const MGMT = [
    item('/immeubles', 'Immeubles', 'immeubles'),
    item('/lots', 'Lots', 'lots'),
    BUDGETS,
    CHARGES,
    DEPENSES,
    DOCUMENTS,
    RESIDENTS,
  ];

  switch (role) {
    case 'prestataire':
      return [
        { label: null, items: [DASHBOARD, item('/incidents', 'Mes interventions', 'tool'), MESSAGES, item('/mes-recus', 'Mes reçus', 'depenses')] },
      ];

    case 'comptable':
      return [
        { label: null, items: [DASHBOARD, item('/incidents', 'Incidents', 'incidents')] },
        { label: 'Gestion comptable', items: [BUDGETS, CHARGES, PAIEMENTS, DEPENSES, DOCUMENTS] },
      ];

    case 'locataire':
      return [
        { label: null, items: [DASHBOARD, INCIDENTS, MESSAGES, PAIEMENTS, ANNONCES, NOTIFS] },
      ];

    case 'proprietaire':
      return [
        { label: null, items: [DASHBOARD, INCIDENTS, MESSAGES, PAIEMENTS, ANNONCES, NOTIFS, DOCUMENTS] },
      ];

    case 'syndic':
      return [
        { label: null, items: [DASHBOARD, INCIDENTS, MESSAGES, PAIEMENTS, ANNONCES, NOTIFS] },
        { label: 'Supervision', items: MGMT },
      ];

    case 'admin':
      return [
        { label: null, items: [DASHBOARD, INCIDENTS, MESSAGES, PAIEMENTS, ANNONCES, NOTIFS] },
        { label: 'Gestion', items: MGMT },
        {
          label: 'Administration',
          items: [
            item('/users', 'Utilisateurs', 'users'),
            item('/admin/verifications', 'Vérifications', 'residents'),
          ],
        },
      ];

    default:
      return [{ label: null, items: [DASHBOARD] }];
  }
}

function NavItem({ to, label, icon }) {
  return (
    <NavLink
      to={to}
      end={to === '/dashboard'}
      style={({ isActive }) => ({
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '9px 16px',
        borderRadius: 8,
        fontSize: 14,
        fontWeight: isActive ? 600 : 400,
        color: isActive ? '#fff' : 'rgba(255,255,255,0.7)',
        background: isActive ? 'rgba(255,255,255,0.15)' : 'transparent',
        textDecoration: 'none',
        transition: 'background .15s, color .15s',
        borderLeft: isActive ? '3px solid #7dd3fc' : '3px solid transparent',
      })}
    >
      {ICONS[icon]}
      {label}
    </NavLink>
  );
}

export default function Sidebar() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const sections = useMemo(() => buildNavSections(user?.role), [user?.role]);

  return (
    <aside style={s.sidebar}>
      <div style={s.logo}>
        <div style={s.logoIcon}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 22h22" />
            <path d="M3 22V6l9-4 9 4v16" />
            <path d="M9 22V12h6v10" />
          </svg>
        </div>
        <div>
          <div style={s.logoName}>CoproGest</div>
          <div style={s.logoSub}>Gestion de copropriete</div>
        </div>
      </div>

      <nav style={s.nav}>
        {sections.map((section, index) => (
          <div key={index} style={s.navSection}>
            {section.label ? <div style={s.sectionLabel}>{section.label}</div> : null}
            {section.items.map((navItem) => (
              <NavItem key={navItem.to} {...navItem} />
            ))}
          </div>
        ))}
      </nav>

      <button style={s.userStrip} onClick={() => navigate('/profile')} title="Mon profil">
        <UserAvatar
          photoUrl={user?.profile_photo_url}
          name={user?.name}
          size={34}
          lightBg
          border="2px solid rgba(255,255,255,0.25)"
        />
        <div style={s.userInfo}>
          <div style={s.userName}>{user?.name ?? '-'}</div>
          <div style={s.userRole}>{ROLE_LABELS[user?.role] ?? user?.role}</div>
        </div>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)"
             strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </aside>
  );
}

const s = {
  sidebar: {
    width: 255,
    minWidth: 255,
    height: '100vh',
    background: 'linear-gradient(180deg, #1e3a5f 0%, #152d4a 100%)',
    display: 'flex',
    flexDirection: 'column',
    position: 'sticky',
    top: 0,
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    overflowY: 'auto',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '20px 20px 16px',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
    marginBottom: 8,
  },
  logoIcon: {
    width: 38,
    height: 38,
    background: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  logoName: { fontSize: 15, fontWeight: 700, color: '#fff', lineHeight: 1.2 },
  logoSub: { fontSize: 11, color: 'rgba(255,255,255,0.5)', lineHeight: 1.2 },
  nav: {
    flex: 1,
    padding: '0 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    overflowY: 'auto',
  },
  navSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    paddingBottom: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: 700,
    color: 'rgba(255,255,255,0.35)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    padding: '12px 16px 4px',
  },
  userStrip: {
    display:     'flex',
    alignItems:  'center',
    gap:         10,
    padding:     '14px 16px',
    marginTop:   'auto',
    background:  'transparent',
    border:      'none',
    borderTop:   '1px solid rgba(255,255,255,0.1)',
    cursor:      'pointer',
    width:       '100%',
    textAlign:   'left',
  },
  userInfo: { overflow: 'hidden' },
  userName: { fontSize: 13, fontWeight: 600, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  userRole: { fontSize: 11, color: 'rgba(255,255,255,0.5)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
};
