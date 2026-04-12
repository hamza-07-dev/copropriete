import { useEffect, useState } from 'react';
import { getMyReceipts, downloadMyReceipt } from '../../services/depenseService';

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

export default function MyReceiptsPage() {
  const [receipts, setReceipts]             = useState([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState('');
  const [downloadingId, setDownloadingId]   = useState(null);
  const [downloadError, setDownloadError]   = useState('');

  useEffect(() => {
    setLoading(true);
    getMyReceipts()
      .then(r => setReceipts(r.data.data ?? []))
      .catch(() => setError('Impossible de charger vos reçus.'))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (id) => {
    setDownloadError('');
    setDownloadingId(id);
    try {
      await downloadMyReceipt(id);
    } catch {
      setDownloadError('Impossible de télécharger le reçu. Veuillez réessayer.');
    } finally {
      setDownloadingId(null);
    }
  };

  const totalPaid = receipts.reduce((s, d) => s + (parseFloat(d.montant) || 0), 0);

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Mes reçus de paiement</h1>
          <p style={s.sub}>
            {receipts.length} reçu{receipts.length !== 1 ? 's' : ''} disponible{receipts.length !== 1 ? 's' : ''}
            {receipts.length > 0 && ` — ${formatNum(totalPaid)} DH au total`}
          </p>
        </div>
      </div>

      {error         && <div style={s.errorBanner}>{error}</div>}
      {downloadError && <div style={s.errorBanner}>{downloadError}</div>}

      <div style={s.card}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#9ca3af', fontSize: 14 }}>
            Chargement de vos reçus…
          </div>
        ) : receipts.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🧾</div>
            <div style={{ fontWeight: 600, color: '#374151', marginBottom: 6 }}>Aucun reçu disponible</div>
            <div style={{ fontSize: 13, color: '#9ca3af' }}>
              Les reçus apparaissent ici une fois vos paiements confirmés par le comptable.
            </div>
          </div>
        ) : (
          <table style={s.table}>
            <thead>
              <tr style={s.thead}>
                <th style={s.th}>Référence</th>
                <th style={s.th}>Libellé</th>
                <th style={s.th}>Incident</th>
                <th style={s.th}>Immeuble</th>
                <th style={{ ...s.th, textAlign: 'right' }}>Montant (DH)</th>
                <th style={s.th}>Date de paiement</th>
                <th style={s.th}>Télécharger</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map(d => (
                <tr key={d.id_depense} style={s.row}>
                  <td style={{ ...s.td, fontWeight: 600, color: '#374151', whiteSpace: 'nowrap' }}>
                    DEP-{String(d.id_depense).padStart(5, '0')}
                  </td>

                  <td style={{ ...s.td, maxWidth: 200 }}>
                    <div style={{ fontWeight: 500, color: '#111827' }}>{d.libelle ?? '—'}</div>
                    {d.description && (
                      <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>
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
                        <div style={{ fontSize: 12, color: '#374151', marginTop: 3, maxWidth: 160, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {d.incident.titre}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: '#9ca3af', fontSize: 12 }}>—</span>
                    )}
                  </td>

                  <td style={{ ...s.td, fontSize: 13, color: '#374151' }}>
                    {d.budget_item?.budget?.immeuble?.nom ?? '—'}
                  </td>

                  <td style={{ ...s.td, textAlign: 'right', fontWeight: 700, color: '#166534', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {formatNum(d.montant)} DH
                  </td>

                  <td style={{ ...s.td, whiteSpace: 'nowrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', borderRadius: 999, padding: '2px 10px', fontSize: 11, fontWeight: 700 }}>
                      ✓ Payé
                    </span>
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{formatDate(d.date_paiement)}</div>
                  </td>

                  <td style={s.td}>
                    <button
                      onClick={() => handleDownload(d.id_depense)}
                      disabled={downloadingId === d.id_depense}
                      style={{
                        ...s.btnDownload,
                        opacity: downloadingId === d.id_depense ? 0.6 : 1,
                        cursor: downloadingId === d.id_depense ? 'default' : 'pointer',
                      }}
                    >
                      {downloadingId === d.id_depense ? 'Téléchargement…' : '↓ PDF'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!loading && receipts.length > 0 && (
        <div style={{ marginTop: 12, fontSize: 12, color: '#9ca3af', textAlign: 'center' }}>
          Les reçus sont générés automatiquement par CoproGest lors de la confirmation de paiement.
        </div>
      )}
    </div>
  );
}

const s = {
  page:        { maxWidth: 960, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  header:      { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  title:       { margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: '#111827' },
  sub:         { margin: 0, fontSize: 13, color: '#6b7280' },
  errorBanner: { background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '12px 16px', marginBottom: 16, fontSize: 14 },
  card:        { background: '#fff', borderRadius: 12, border: '1px solid #f3f4f6', boxShadow: '0 1px 4px rgba(0,0,0,0.07)', overflow: 'hidden' },
  table:       { width: '100%', borderCollapse: 'collapse' },
  thead:       { background: '#f9fafb' },
  th:          { padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #f3f4f6' },
  td:          { padding: '12px 16px', borderBottom: '1px solid #f9fafb', verticalAlign: 'middle' },
  row:         { transition: 'background .1s' },
  btnDownload: { background: '#1e40af', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 14px', fontSize: 12, fontWeight: 600, fontFamily: 'inherit', whiteSpace: 'nowrap' },
};
