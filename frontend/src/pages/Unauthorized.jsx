import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Unauthorized() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const roleLabel = user?.role?.nom_role || user?.role || '-';

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.icon}>🔒</div>
        <h1 style={s.title}>Accès refusé</h1>
        <p style={s.text}>
          Vous n'avez pas les permissions nécessaires pour accéder à cette page.
        </p>
        {user && (
          <p style={s.role}>
            Connecté en tant que <strong>{user.name}</strong> — rôle :{' '}
            <span style={s.roleBadge}>{roleLabel}</span>
          </p>
        )}
        <div style={s.actions}>
          <button style={s.btnPrimary} onClick={() => navigate('/')}>
            Retour au tableau de bord
          </button>
          <button style={s.btnSecondary} onClick={() => navigate(-1)}>
            Page précédente
          </button>
        </div>
      </div>
    </div>
  );
}

const s = {
  page:        { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f9fafb', fontFamily: "'Segoe UI', system-ui, sans-serif", padding: 24 },
  card:        { background: '#fff', borderRadius: 16, padding: '48px 40px', maxWidth: 460, width: '100%', textAlign: 'center', boxShadow: '0 4px 24px rgba(0,0,0,.08)' },
  icon:        { fontSize: 56, marginBottom: 16 },
  title:       { margin: '0 0 12px', fontSize: 26, fontWeight: 700, color: '#111827' },
  text:        { margin: '0 0 16px', fontSize: 15, color: '#6b7280', lineHeight: 1.6 },
  role:        { margin: '0 0 28px', fontSize: 14, color: '#6b7280' },
  roleBadge:   { background: '#f3f4f6', color: '#374151', padding: '2px 8px', borderRadius: 6, fontSize: 13, fontWeight: 600 },
  actions:     { display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' },
  btnPrimary:  { background: 'linear-gradient(135deg,#1e3a5f,#2d6a9f)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  btnSecondary:{ background: '#fff', color: '#374151', border: '1.5px solid #d1d5db', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 500, cursor: 'pointer' },
};
