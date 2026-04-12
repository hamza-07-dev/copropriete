import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getDepenses, payDepense, downloadReceipt } from '../../services/depenseService';
import { getBudgets } from '../../services/budgetService';

function Sk({ w = '100%', h = 16, r = 4 }) {
  return <div style={{ width: w, height: h, borderRadius: r, background: '#e5e7eb', animation: 'pulse 1.5s ease-in-out infinite' }} />;
}

function formatNum(v) {
  if (v == null) return '—';
  return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatIncidentRef(idIncident) {
  if (!idIncident) return '—';
  return `INC-${String(idIncident).padStart(4, '0')}`;
}

function StatCard({ label, value, sub, color = '#111827', bg = '#f9fafb', border = '#e5e7eb' }) {
  return (
    <div style={{ flex: 1, minWidth: 180, background: bg, border: `1px solid ${border}`, borderRadius: 12, padding: '16px 20px' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

function StatusBadge({ statut, datePaiement }) {
  const paid = statut === 'payee';
  return (
    <div>
      <span style={{
        display: 'inline-block',
        background: paid ? '#dcfce7' : '#fff7ed',
        color: paid ? '#166534' : '#c2410c',
        border: `1px solid ${paid ? '#bbf7d0' : '#fed7aa'}`,
        borderRadius: 999,
        padding: '2px 10px',
        fontSize: 11,
        fontWeight: 700,
      }}>
        {paid ? '✓ Payée' : 'En attente'}
      </span>
      {paid && datePaiement && (
        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2 }}>{formatDate(datePaiement)}</div>
      )}
    </div>
  );
}

export default function DepenseList() {
  const { isAdmin, isSyndic, isComptable } = useAuth();
  const [items, setItems]     = useState([]);
  const [stats, setStats]     = useState(null);
  const [meta, setMeta]       = useState(null);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [search, setSearch]   = useState('');
  const [budgetId, setBudgetId] = useState('');
  const [budgets, setBudgets] = useState([]);
  const [payingId, setPayingId]         = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [payError, setPayError] = useState('');

  const canPay = isAdmin || isComptable;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getDepenses(page, { search, budget_id: budgetId });
      setItems(data.data?.data ?? []);
      setMeta(data.data);
      setStats(data.stats ?? null);
    } catch {
      setError('Impossible de charger les dépenses.');
    } finally {
      setLoading(false);
    }
  }, [page, search, budgetId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    getBudgets({ per_page: 200 })
      .then(r => setBudgets(r.data.data?.data || []))
      .catch(() => {});
  }, []);

  const handlePay = async (depenseId) => {
    setPayError('');
    setPayingId(depenseId);
    try {
      await payDepense(depenseId);
      setItems(prev => prev.map(d =>
        d.id_depense === depenseId ? { ...d, statut: 'payee', date_paiement: new Date().toISOString().slice(0, 10) } : d
      ));
      if (stats) setStats(prev => ({ ...prev })); // trigger re-render; full stats reload on next fetch
    } catch (err) {
      setPayError(err?.response?.data?.message || 'Erreur lors du paiement.');
    } finally {
      setPayingId(null);
    }
  };

  const handleDownload = async (depenseId) => {
    setDownloadingId(depenseId);
    try {
      await downloadReceipt(depenseId);
    } catch {
      // silently ignore
    } finally {
      setDownloadingId(null);
    }
  };

  const budgetLabel = (d) => {
    if (!d.budget_item?.budget) return '—';
    const b = d.budget_item.budget;
    return `${b.annee || b.year || ''} ${b.type || ''}`.trim() || `Budget #${b.id}`;
  };

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Dépenses</h1>
          <p style={s.sub}>
            Dépenses réelles issues des interventions validées — {meta?.total ?? '…'} entrée{(meta?.total ?? 0) !== 1 ? 's' : ''}
          </p>
        </div>
        {isSyndic && (
          <div style={s.infoBanner}>Lecture seule — vos immeubles assignés</div>
        )}
      </div>

      {error    && <div style={s.errorBanner}>{error}</div>}
      {payError && <div style={s.errorBanner}>{payError}</div>}

      {/* Stats cards */}
      {!loading && (
        <div style={s.cards}>
          <StatCard
            label="Nombre de dépenses"
            value={stats?.count ?? meta?.total ?? '—'}
            sub="total filtré"
          />
          <StatCard
            label="Total dépenses"
            value={`${formatNum(stats?.total_amount)} DH`}
            sub="montant filtré"
            bg="#fff7ed" border="#fed7aa" color="#c2410c"
          />
          <StatCard
            label="Dépenses ce mois"
            value={`${formatNum(stats?.this_month)} DH`}
            sub={new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
            bg="#f0fdf4" border="#bbf7d0" color="#166534"
          />
        </div>
      )}

      <div style={s.card}>
        {/* Filters */}
        <div style={s.filters}>
          <input
            style={s.input}
            placeholder="Rechercher par libellé, prestataire ou incident…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
          <select
            style={{ ...s.input, maxWidth: 240 }}
            value={budgetId}
            onChange={e => { setBudgetId(e.target.value); setPage(1); }}
          >
            <option value="">Tous les budgets</option>
            {budgets.map(b => (
              <option key={b.id} value={b.id}>
                {b.annee || b.year || ''} {b.type || ''} — {b.immeuble?.nom || `Budget #${b.id}`}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>Date</th>
              <th style={s.th}>Libellé</th>
              <th style={s.th}>Incident</th>
              <th style={s.th}>Prestataire</th>
              <th style={s.th}>Budget lié</th>
              <th style={{ ...s.th, textAlign: 'right' }}>Montant (DH)</th>
              <th style={s.th}>Statut</th>
              {canPay && <th style={s.th}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(6)].map((_, i) => (
                <tr key={i}>
                  {[...Array(canPay ? 8 : 7)].map((_, j) => (
                    <td key={j} style={s.td}><Sk w={j === 5 ? 80 : '70%'} /></td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={canPay ? 8 : 7} style={{ ...s.td, textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                  Aucune dépense trouvée.
                </td>
              </tr>
            ) : items.map(d => {
              const isPaid = d.statut === 'payee';
              return (
                <tr key={d.id_depense} style={s.row}>
                  <td style={{ ...s.td, fontSize: 13, color: '#374151', whiteSpace: 'nowrap' }}>
                    {formatDate(d.date_expense)}
                  </td>
                  <td style={{ ...s.td, fontWeight: 600, color: '#111827', maxWidth: 220 }}>
                    <div>{d.libelle ?? '—'}</div>
                    {d.description && (
                      <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 400, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }}>
                        {d.description}
                      </div>
                    )}
                  </td>
                  <td style={s.td}>
                    {d.incident ? (
                      <div>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#1e40af', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 4, padding: '1px 6px' }}>
                          {formatIncidentRef(d.incident.id_incident)}
                        </span>
                        <div style={{ fontSize: 12, color: '#374151', marginTop: 2, maxWidth: 160, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {d.incident.titre}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: '#9ca3af', fontSize: 12 }}>—</span>
                    )}
                  </td>
                  <td style={{ ...s.td, fontSize: 13 }}>
                    {d.prestataire ? (
                      <span style={{ fontWeight: 500, color: '#374151' }}>{d.prestataire.name}</span>
                    ) : (
                      <span style={{ color: '#9ca3af' }}>—</span>
                    )}
                  </td>
                  <td style={{ ...s.td, fontSize: 12, color: '#6b7280' }}>
                    {budgetLabel(d)}
                  </td>
                  <td style={{ ...s.td, textAlign: 'right', fontWeight: 700, color: '#7c3aed', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatNum(d.montant)} DH
                  </td>
                  <td style={s.td}>
                    <StatusBadge statut={d.statut} datePaiement={d.date_paiement} />
                  </td>
                  {canPay && (
                    <td style={{ ...s.td, whiteSpace: 'nowrap' }}>
                      {!isPaid ? (
                        <button
                          onClick={() => handlePay(d.id_depense)}
                          disabled={payingId === d.id_depense}
                          style={{ ...s.btnPay, opacity: payingId === d.id_depense ? 0.6 : 1, cursor: payingId === d.id_depense ? 'default' : 'pointer' }}
                        >
                          {payingId === d.id_depense ? '…' : 'Payer'}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleDownload(d.id_depense)}
                          disabled={downloadingId === d.id_depense}
                          style={{ ...s.btnDownload, opacity: downloadingId === d.id_depense ? 0.6 : 1, cursor: downloadingId === d.id_depense ? 'default' : 'pointer' }}
                        >
                          {downloadingId === d.id_depense ? '…' : '↓ Reçu'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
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

      <div style={{ marginTop: 16, fontSize: 12, color: '#9ca3af', textAlign: 'center' }}>
        Les dépenses sont générées automatiquement depuis les interventions validées. Aucune saisie manuelle n'est possible.
      </div>
    </div>
  );
}

const s = {
  page:        { maxWidth: 1200, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  header:      { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20, flexWrap: 'wrap', gap: 12 },
  title:       { margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: '#111827' },
  sub:         { margin: 0, fontSize: 13, color: '#6b7280' },
  cards:       { display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 },
  errorBanner: { background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '12px 16px', marginBottom: 20, fontSize: 14 },
  infoBanner:  { background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', borderRadius: 10, padding: '8px 16px', fontSize: 12, alignSelf: 'center' },
  card:        { background: '#fff', borderRadius: 12, border: '1px solid #f3f4f6', boxShadow: '0 1px 4px rgba(0,0,0,0.07)', overflow: 'hidden' },
  filters:     { display: 'flex', gap: 10, padding: '14px 20px', borderBottom: '1px solid #f3f4f6', flexWrap: 'wrap' },
  input:       { flex: 1, minWidth: 200, padding: '9px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit', background: '#fff' },
  table:       { width: '100%', borderCollapse: 'collapse' },
  thead:       { background: '#f9fafb' },
  th:          { padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #f3f4f6' },
  td:          { padding: '11px 16px', borderBottom: '1px solid #f9fafb', verticalAlign: 'middle' },
  row:         { transition: 'background .1s' },
  pagination:  { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, padding: '14px 20px', borderTop: '1px solid #f3f4f6' },
  pageBtn:     { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6, padding: '7px 16px', fontSize: 13, cursor: 'pointer', fontWeight: 500, color: '#374151' },
  pageInfo:    { fontSize: 13, color: '#6b7280', fontWeight: 500 },
  btnPay:      { background: '#166534', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, fontFamily: 'inherit' },
  btnDownload: { background: '#1e40af', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, fontFamily: 'inherit' },
};
