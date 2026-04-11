import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getUsers, deleteUser } from '../../services/userService';

const ROLE_LABELS = {
  admin:        'Administrateur',
  syndic:       'Syndic',
  proprietaire: 'Copropriétaire',
  locataire:    'Locataire',
  prestataire:  'Prestataire',
  comptable:    'Comptable',
};
const ROLE_COLORS = {
  admin:        { bg: '#fef2f2', color: '#dc2626' },
  syndic:       { bg: '#eff6ff', color: '#2563eb' },
  proprietaire: { bg: '#f0fdf4', color: '#16a34a' },
  locataire:    { bg: '#fefce8', color: '#ca8a04' },
  prestataire:  { bg: '#f5f3ff', color: '#7c3aed' },
  comptable:    { bg: '#fff7ed', color: '#ea580c' },
};

function Sk({ w = '100%', h = 16, r = 4 }) {
  return <div style={{ width: w, height: h, borderRadius: r, background: '#e5e7eb', animation: 'pulse 1.5s ease-in-out infinite' }} />;
}

function getRoleKey(role) {
  return role?.nom_role || role || '';
}

export default function UserList() {
  const { user: me } = useAuth();
  const [users,     setUsers]     = useState([]);
  const [meta,      setMeta]      = useState(null);
  const [page,      setPage]      = useState(1);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [search,    setSearch]    = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [deleting,  setDeleting]  = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getUsers(page);
      setUsers(data.data?.data ?? []);
      setMeta(data.data);
    } catch {
      setError('Impossible de charger les utilisateurs.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cet utilisateur définitivement ?')) return;
    setDeleting(id);
    try {
      await deleteUser(id);
      load();
    } catch {
      alert('Erreur lors de la suppression.');
    } finally {
      setDeleting(null);
    }
  };

  const visible = users
    .map((u) => ({
      ...u,
      roleKey: getRoleKey(u.role),
    }))
    .filter((u) => {
      const q = search.toLowerCase();
      const matchSearch = !q ||
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q);
      const matchRole = !roleFilter || u.roleKey === roleFilter;
      return matchSearch && matchRole;
    });

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Utilisateurs</h1>
          <p style={s.sub}>Gestion de tous les comptes ({meta?.total ?? '…'})</p>
        </div>
        <button style={s.btnPrimary}>+ Nouvel utilisateur</button>
      </div>

      {error && <div style={s.errorBanner}>{error}</div>}

      <div style={s.card}>
        <div style={s.filters}>
          <input
            style={s.input}
            placeholder="Rechercher par nom ou email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select style={s.select} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
            <option value="">Tous les rôles</option>
            {Object.entries(ROLE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>Utilisateur</th>
              <th style={s.th}>Email</th>
              <th style={s.th}>Rôle</th>
              <th style={s.th}>Membre depuis</th>
              <th style={s.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(7)].map((_, i) => (
                <tr key={i}>
                  <td style={s.td}><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Sk w={32} h={32} r={16} /><Sk w={120} h={14} /></div></td>
                  {[...Array(3)].map((_, j) => <td key={j} style={s.td}><Sk w="70%" /></td>)}
                  <td style={s.td}><Sk w={70} /></td>
                </tr>
              ))
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ ...s.td, textAlign: 'center', color: '#9ca3af', padding: 36 }}>
                  Aucun utilisateur trouvé.
                </td>
              </tr>
            ) : visible.map(u => {
              const rc = ROLE_COLORS[u.roleKey] ?? { bg: '#f3f4f6', color: '#374151' };
              return (
                <tr key={u.id} style={s.row}>
                  <td style={s.td}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ ...s.avatar, background: rc.bg, color: rc.color }}>
                        {u.name?.[0]?.toUpperCase() ?? '?'}
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>{u.name}</span>
                    </div>
                  </td>
                  <td style={{ ...s.td, color: '#6b7280', fontSize: 13 }}>{u.email}</td>
                  <td style={s.td}>
                    <span style={{ ...s.badge, background: rc.bg, color: rc.color }}>
                      {ROLE_LABELS[u.roleKey] || u.roleKey || 'Utilisateur'}
                    </span>
                  </td>
                  <td style={{ ...s.td, color: '#9ca3af', fontSize: 13 }}>
                    {u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td style={s.td}>
                    {u.id !== me?.id && (
                      <button
                        style={s.btnDanger}
                        disabled={deleting === u.id}
                        onClick={() => handleDelete(u.id)}
                      >
                        {deleting === u.id ? '…' : 'Supprimer'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {meta && meta.last_page > 1 && (
          <div style={s.pagination}>
            <button style={s.pageBtn} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              ← Précédent
            </button>
            <span style={s.pageInfo}>Page {meta.current_page} / {meta.last_page}</span>
            <button style={s.pageBtn} disabled={page >= meta.last_page} onClick={() => setPage(p => p + 1)}>
              Suivant →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const s = {
  page:       { maxWidth: 1200, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  header:     { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 },
  title:      { margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: '#111827' },
  sub:        { margin: 0, fontSize: 13, color: '#6b7280' },
  btnPrimary: { background: 'linear-gradient(135deg, #1e3a5f, #2d6a9f)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  errorBanner:{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '12px 16px', marginBottom: 20, fontSize: 14 },
  card:       { background: '#fff', borderRadius: 12, border: '1px solid #f3f4f6', boxShadow: '0 1px 4px rgba(0,0,0,0.07)', overflow: 'hidden' },
  filters:    { display: 'flex', gap: 10, padding: '16px 20px', borderBottom: '1px solid #f3f4f6', flexWrap: 'wrap' },
  input:      { flex: 1, minWidth: 200, padding: '9px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' },
  select:     { padding: '9px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, background: '#fff', outline: 'none', fontFamily: 'inherit' },
  table:      { width: '100%', borderCollapse: 'collapse' },
  thead:      { background: '#f9fafb' },
  th:         { padding: '10px 20px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #f3f4f6' },
  td:         { padding: '12px 20px', borderBottom: '1px solid #f9fafb', verticalAlign: 'middle' },
  row:        { transition: 'background .1s' },
  avatar:     { width: 32, height: 32, borderRadius: '50%', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  badge:      { padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600 },
  btnDanger:  { background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer' },
  pagination: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, padding: '16px 20px', borderTop: '1px solid #f3f4f6' },
  pageBtn:    { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6, padding: '7px 16px', fontSize: 13, cursor: 'pointer', fontWeight: 500, color: '#374151' },
  pageInfo:   { fontSize: 13, color: '#6b7280', fontWeight: 500 },
};
