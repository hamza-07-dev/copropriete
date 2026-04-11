import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getDepenses, deleteDepense } from '../../services/depenseService';

function Sk({ w = '100%', h = 16, r = 4 }) {
  return <div style={{ width: w, height: h, borderRadius: r, background: '#e5e7eb', animation: 'pulse 1.5s ease-in-out infinite' }} />;
}

function formatNum(v) {
  if (v == null) return '—';
  return new Intl.NumberFormat('fr-FR').format(v);
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function DepenseList() {
  const { isAdmin, isSyndic, isComptable } = useAuth();
  const [depenses, setDepenses] = useState([]);
  const [meta,     setMeta]     = useState(null);
  const [page,     setPage]     = useState(1);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [search,   setSearch]   = useState('');
  const [deleting, setDeleting] = useState(null);

  const canWrite = isAdmin || isComptable;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getDepenses(page);
      setDepenses(data.data?.data ?? []);
      setMeta(data.data);
    } catch {
      setError('Impossible de charger les dépenses.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cette dépense ?')) return;
    setDeleting(id);
    try { await deleteDepense(id); load(); }
    catch { alert('Erreur lors de la suppression.'); }
    finally { setDeleting(null); }
  };

  const visible = depenses.filter(d => {
    const q = search.toLowerCase();
    return !q || d.libelle?.toLowerCase().includes(q) || d.immeuble?.nom?.toLowerCase().includes(q);
  });

  const totalMontant = visible.reduce((acc, d) => acc + (parseFloat(d.montant) || 0), 0);

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Dépenses</h1>
          <p style={s.sub}>
            {isComptable || isAdmin ? 'Gestion comptable des dépenses par immeuble' : 'Supervision des dépenses par immeuble'}
            {' '}— {meta?.total ?? '…'} au total
          </p>
        </div>
        {canWrite && <button style={s.btnPrimary}>+ Nouvelle dépense</button>}
      </div>

      {error && <div style={s.errorBanner}>{error}</div>}

      {isSyndic && (
        <div style={s.infoBanner}>
          Vous consultez les dépenses en lecture seule sur vos immeubles assignés.
        </div>
      )}

      <div style={s.card}>
        <div style={s.filters}>
          <input
            style={s.input}
            placeholder="Rechercher par libellé ou immeuble…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {!loading && visible.length > 0 && (
            <div style={s.totalChip}>
              Total : <strong>{formatNum(totalMontant)} DH</strong>
            </div>
          )}
        </div>

        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>Libellé</th>
              <th style={s.th}>Montant</th>
              <th style={s.th}>Immeuble</th>
              <th style={s.th}>Date</th>
              <th style={s.th}>Description</th>
              {canWrite && <th style={s.th}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(7)].map((_, i) => (
                <tr key={i}>
                  {[...Array(canWrite ? 6 : 5)].map((_, j) => (
                    <td key={j} style={s.td}><Sk w={j === 1 ? 80 : '70%'} /></td>
                  ))}
                </tr>
              ))
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={canWrite ? 6 : 5} style={{ ...s.td, textAlign: 'center', color: '#9ca3af', padding: 36 }}>
                  Aucune dépense trouvée.
                </td>
              </tr>
            ) : visible.map(d => (
              <tr key={d.id_depense} style={s.row}>
                <td style={{ ...s.td, fontWeight: 600, color: '#111827' }}>{d.libelle}</td>
                <td style={{ ...s.td, fontWeight: 700, color: '#7c3aed', fontVariantNumeric: 'tabular-nums' }}>
                  {formatNum(d.montant)} DH
                </td>
                <td style={{ ...s.td, fontSize: 13, color: '#374151' }}>{d.immeuble?.nom ?? '—'}</td>
                <td style={{ ...s.td, fontSize: 13, color: '#9ca3af' }}>{formatDate(d.date_expense)}</td>
                <td style={{ ...s.td, fontSize: 13, color: '#6b7280', maxWidth: 220 }}>
                  <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {d.description ?? '—'}
                  </span>
                </td>
                {canWrite && (
                  <td style={s.td}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button style={s.btnSm}>Modifier</button>
                      <button
                        style={s.btnDanger}
                        disabled={deleting === d.id_depense}
                        onClick={() => handleDelete(d.id_depense)}
                      >
                        {deleting === d.id_depense ? '…' : 'Supprimer'}
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {meta && meta.last_page > 1 && (
          <div style={s.pagination}>
            <button style={s.pageBtn} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Précédent</button>
            <span style={s.pageInfo}>Page {meta.current_page} / {meta.last_page}</span>
            <button style={s.pageBtn} disabled={page >= meta.last_page} onClick={() => setPage(p => p + 1)}>Suivant →</button>
          </div>
        )}
      </div>
    </div>
  );
}

const s = {
  page:        { maxWidth: 1200, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  header:      { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 },
  title:       { margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: '#111827' },
  sub:         { margin: 0, fontSize: 13, color: '#6b7280' },
  btnPrimary:  { background: 'linear-gradient(135deg, #1e3a5f, #2d6a9f)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  errorBanner: { background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '12px 16px', marginBottom: 20, fontSize: 14 },
  infoBanner:  { background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', borderRadius: 10, padding: '10px 16px', marginBottom: 20, fontSize: 13 },
  card:        { background: '#fff', borderRadius: 12, border: '1px solid #f3f4f6', boxShadow: '0 1px 4px rgba(0,0,0,0.07)', overflow: 'hidden' },
  filters:     { display: 'flex', gap: 10, padding: '16px 20px', borderBottom: '1px solid #f3f4f6', flexWrap: 'wrap', alignItems: 'center' },
  input:       { flex: 1, minWidth: 200, padding: '9px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit' },
  totalChip:   { marginLeft: 'auto', fontSize: 13, color: '#374151', background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 8, padding: '6px 14px' },
  table:       { width: '100%', borderCollapse: 'collapse' },
  thead:       { background: '#f9fafb' },
  th:          { padding: '10px 20px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #f3f4f6' },
  td:          { padding: '12px 20px', borderBottom: '1px solid #f9fafb', verticalAlign: 'middle' },
  row:         { transition: 'background .1s' },
  btnSm:       { background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 500, cursor: 'pointer' },
  btnDanger:   { background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 500, cursor: 'pointer' },
  pagination:  { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, padding: '16px 20px', borderTop: '1px solid #f3f4f6' },
  pageBtn:     { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6, padding: '7px 16px', fontSize: 13, cursor: 'pointer', fontWeight: 500, color: '#374151' },
  pageInfo:    { fontSize: 13, color: '#6b7280', fontWeight: 500 },
};
