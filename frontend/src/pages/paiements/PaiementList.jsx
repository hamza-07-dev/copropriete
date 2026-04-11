import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getCharges } from '../../services/chargeService';
import {
  confirmStripeCheckout,
  createPaiement,
  createStripeCheckout,
  getFinancePayers,
  getPaiements,
} from '../../services/paiementService';
import { downloadDocument } from '../../services/documentService';

const INITIAL_FILTERS = {
  payment_status: '',
  mode_paiement: '',
  search: '',
};

export default function PaiementList() {
  const { user } = useAuth();
  const canAccess = user?.role && user.role !== 'prestataire';
  const isResident = user?.role === 'locataire' || user?.role === 'proprietaire';
  const isFinanceOperator = user?.role === 'admin' || user?.role === 'comptable';
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [payments, setPayments] = useState([]);
  const [charges, setCharges] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [manualModal, setManualModal] = useState({ open: false, charge: null });
  const [manualForm, setManualForm] = useState({
    id_charge: '',
    id_utilisateur: '',
    montant: '',
    date_paiement: new Date().toISOString().slice(0, 10),
    mode_paiement: 'virement',
  });

  const stripeSessionId = useMemo(() => new URLSearchParams(window.location.search).get('stripe_session_id'), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [paymentRes, chargeRes, usersRes] = await Promise.all([
        getPaiements({ ...filters, per_page: 100 }),
        getCharges({ per_page: 100 }),
        isFinanceOperator ? getFinancePayers() : Promise.resolve({ data: { data: [] } }),
      ]);

      setPayments(paymentRes.data.data?.data || []);
      setCharges(chargeRes.data.data?.data || []);
      setUsers(usersRes.data?.data || []);
    } catch {
      setError('Impossible de charger les données de facturation.');
    } finally {
      setLoading(false);
    }
  }, [filters, isFinanceOperator]);

  useEffect(() => {
    if (canAccess) {
      load();
    }
  }, [canAccess, load]);

  useEffect(() => {
    async function confirmStripe() {
      if (!stripeSessionId) return;

      try {
        await confirmStripeCheckout(stripeSessionId);
        setSuccess('Paiement Stripe confirmé avec succès.');
        window.history.replaceState({}, document.title, '/paiements');
        await load();
      } catch (err) {
        setError(err.response?.data?.message || 'Impossible de confirmer le paiement Stripe.');
      }
    }

    confirmStripe();
  }, [load, stripeSessionId]);

  const paidByCharge = useMemo(() => {
    const totals = new Map();
    payments.forEach((payment) => {
      if (payment.payment_status === 'succeeded') {
        totals.set(payment.id_charge, (totals.get(payment.id_charge) || 0) + Number(payment.montant || 0));
      }
    });
    return totals;
  }, [payments]);

  const outstandingCharges = useMemo(() => {
    if (!isResident) return [];

    return charges
      .filter((charge) => ['published', 'partially_paid', 'overdue'].includes(charge.status))
      .map((charge) => ({
        ...charge,
        remainingAmount: Math.max(0, Number(charge.montant || 0) - Number(paidByCharge.get(charge.id_charge) || 0)),
      }))
      .filter((charge) => charge.remainingAmount > 0.001);
  }, [charges, isResident, paidByCharge]);

  const filteredPayments = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    return payments.filter((payment) => {
      if (filters.payment_status && payment.payment_status !== filters.payment_status) return false;
      if (filters.mode_paiement && payment.mode_paiement !== filters.mode_paiement) return false;

      if (!query) return true;

      const haystack = [
        payment.reference,
        payment.utilisateur?.name,
        payment.charge?.libelle,
        payment.charge?.immeuble?.nom,
        payment.mode_paiement,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [filters, payments]);

  if (!canAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const openManualPayment = (charge) => {
    setManualModal({ open: true, charge });
    setManualForm({
      id_charge: String(charge.id_charge),
      id_utilisateur: '',
      montant: charge.remainingAmount.toFixed(2),
      date_paiement: new Date().toISOString().slice(0, 10),
      mode_paiement: 'virement',
    });
  };

  const openOperatorManualPayment = () => {
    setManualModal({ open: true, charge: null });
    setManualForm({
      id_charge: '',
      id_utilisateur: '',
      montant: '',
      date_paiement: new Date().toISOString().slice(0, 10),
      mode_paiement: 'virement',
    });
  };

  const handleManualChargeChange = (chargeId) => {
    const selectedCharge = charges.find((charge) => String(charge.id_charge) === String(chargeId));
    setManualForm((current) => ({
      ...current,
      id_charge: chargeId,
      montant: selectedCharge ? String(selectedCharge.montant || '') : current.montant,
    }));
  };

  const submitManualPayment = async () => {
    const chargeId = manualModal.charge?.id_charge || Number(manualForm.id_charge);
    if (!chargeId) return;

    setPayingId(chargeId);
    setError('');

    try {
      await createPaiement({
        montant: Number(manualForm.montant),
        date_paiement: manualForm.date_paiement,
        statut: 'payé',
        payment_status: 'succeeded',
        mode_paiement: manualForm.mode_paiement,
        id_charge: chargeId,
        ...(isFinanceOperator && manualForm.id_utilisateur ? { id_utilisateur: Number(manualForm.id_utilisateur) } : {}),
      });

      setManualModal({ open: false, charge: null });
      setSuccess('Paiement enregistré avec succès.');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de créer le paiement.');
    } finally {
      setPayingId(null);
    }
  };

  const startStripePayment = async (charge) => {
    setPayingId(charge.id_charge);
    setError('');

    try {
      const successUrl = `${window.location.origin}/paiements?stripe_session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${window.location.origin}/paiements?stripe_cancelled=1`;
      const { data } = await createStripeCheckout({
        id_charge: charge.id_charge,
        success_url: successUrl,
        cancel_url: cancelUrl,
      });

      const checkoutUrl = data.data?.checkout_url;

      if (!checkoutUrl) {
        throw new Error('Session Stripe invalide');
      }

      window.location.href = checkoutUrl;
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Impossible de lancer Stripe.');
      setPayingId(null);
    }
  };

  const handleReceiptDownload = async (payment) => {
    if (!payment.receipt_document_id && !payment.receipt_document?.id_document) return;

    try {
      const documentId = payment.receipt_document_id || payment.receipt_document?.id_document;
      const response = await downloadDocument(documentId);
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${payment.reference || `recu-${payment.id_paiement}`}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Impossible de télécharger le reçu.');
    }
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Paiements</h1>
          <p style={s.sub}>
            {isFinanceOperator
              ? 'Espace comptable pour enregistrer, contrôler et suivre les règlements.'
              : 'Suivi des règlements, paiements test et reçus PDF liés aux documents.'}
          </p>
        </div>
        {isFinanceOperator ? (
          <button style={s.primaryButton} type="button" onClick={openOperatorManualPayment}>
            Enregistrer un paiement
          </button>
        ) : null}
      </div>

      {error ? <div style={s.errorBanner}>{error}</div> : null}
      {success ? <div style={s.successBanner}>{success}</div> : null}

      {isResident ? (
        <div style={s.card}>
          <div style={s.sectionHeader}>
            <h2 style={s.sectionTitle}>Charges à payer</h2>
            <span style={s.sectionMeta}>{outstandingCharges.length} en attente</span>
          </div>

          {loading ? (
            <div style={s.placeholder}>Chargement...</div>
          ) : outstandingCharges.length ? (
            <div style={s.chargeGrid}>
              {outstandingCharges.map((charge) => (
                <div key={charge.id_charge} style={s.chargeCard}>
                  <div style={s.chargeCardTitle}>{charge.libelle}</div>
                  <div style={s.chargeMeta}>{charge.immeuble?.nom || '-'}{charge.lot?.numero_lot ? ` / ${charge.lot.numero_lot}` : ''}</div>
                  <div style={s.amount}>{formatMoney(charge.remainingAmount)}</div>
                  <div style={s.chargeMeta}>Échéance: {formatDate(charge.due_date)}</div>
                  <div style={s.inlineActions}>
                    <button style={s.secondaryButton} type="button" onClick={() => openManualPayment(charge)} disabled={payingId === charge.id_charge}>
                      Payer
                    </button>
                    <button style={s.primaryButton} type="button" onClick={() => startStripePayment(charge)} disabled={payingId === charge.id_charge}>
                      Stripe test
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={s.placeholder}>Aucune charge payable.</div>
          )}
        </div>
      ) : null}

      <div style={s.card}>
        <div style={s.sectionHeader}>
          <h2 style={s.sectionTitle}>Historique des paiements</h2>
          <span style={s.sectionMeta}>{filteredPayments.length} paiements</span>
        </div>

        <div style={s.filters}>
          <input style={s.input} placeholder="Rechercher un paiement..." value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} />
          <select style={s.select} value={filters.payment_status} onChange={(event) => setFilters((current) => ({ ...current, payment_status: event.target.value }))}>
            <option value="">Tous statuts</option>
            <option value="pending">En attente</option>
            <option value="succeeded">Réussi</option>
            <option value="failed">Échoué</option>
            <option value="refunded">Remboursé</option>
          </select>
          <select style={s.select} value={filters.mode_paiement} onChange={(event) => setFilters((current) => ({ ...current, mode_paiement: event.target.value }))}>
            <option value="">Tous modes</option>
            <option value="cash">Cash</option>
            <option value="virement">Virement</option>
            <option value="cheque">Chèque</option>
            <option value="stripe">Stripe</option>
          </select>
        </div>

        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>Référence</th>
              <th style={s.th}>Charge</th>
              <th style={s.th}>Payeur</th>
              <th style={s.th}>Montant</th>
              <th style={s.th}>Mode</th>
              <th style={s.th}>Statut</th>
              <th style={s.th}>Date</th>
              <th style={s.th}>Reçu</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td style={s.emptyCell} colSpan={8}>Chargement...</td></tr>
            ) : filteredPayments.length ? (
              filteredPayments.map((payment) => (
                <tr key={payment.id_paiement}>
                  <td style={s.td}>{payment.reference || `PAY-${payment.id_paiement}`}</td>
                  <td style={s.td}>{payment.charge?.libelle || '-'}</td>
                  <td style={s.td}>{payment.utilisateur?.name || '-'}</td>
                  <td style={s.td}>{formatMoney(payment.montant)}</td>
                  <td style={s.td}>{payment.mode_paiement || '-'}</td>
                  <td style={s.td}><PaymentStatusBadge status={payment.payment_status} /></td>
                  <td style={s.td}>{formatDateTime(payment.paid_at || payment.date_paiement || payment.created_at)}</td>
                  <td style={s.td}>
                    {payment.receipt_document_id || payment.receipt_document ? (
                      <button style={s.secondaryButton} type="button" onClick={() => handleReceiptDownload(payment)}>
                        Télécharger
                      </button>
                    ) : (
                      <span style={s.muted}>Indisponible</span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td style={s.emptyCell} colSpan={8}>Aucun paiement</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {manualModal.open ? (
        <div style={s.overlay} onClick={() => setManualModal({ open: false, charge: null })}>
          <div style={s.modal} onClick={(event) => event.stopPropagation()}>
            <div style={s.sectionHeader}>
              <h3 style={s.sectionTitle}>{isFinanceOperator ? 'Enregistrement comptable' : 'Paiement manuel'}</h3>
              <button style={s.closeButton} type="button" onClick={() => setManualModal({ open: false, charge: null })}>×</button>
            </div>
            <div style={s.formGrid}>
              {isFinanceOperator ? (
                <>
                  <Field label="Charge" full>
                    <select style={s.select} value={manualForm.id_charge} onChange={(event) => handleManualChargeChange(event.target.value)}>
                      <option value="">Sélectionner une charge</option>
                      {charges.map((charge) => (
                        <option key={charge.id_charge} value={charge.id_charge}>
                          {charge.libelle} - {formatMoney(charge.montant)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Payeur" full>
                    <select style={s.select} value={manualForm.id_utilisateur} onChange={(event) => setManualForm((current) => ({ ...current, id_utilisateur: event.target.value }))}>
                      <option value="">Sélectionner un copropriétaire / payeur</option>
                      {users
                        .filter((candidate) => ['proprietaire', 'copropriétaire', 'locataire'].includes(candidate.role))
                        .map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.name} - {candidate.email}
                          </option>
                        ))}
                    </select>
                  </Field>
                </>
              ) : null}
              <Field label="Montant">
                <input style={s.input} type="number" min="0" step="0.01" value={manualForm.montant} onChange={(event) => setManualForm((current) => ({ ...current, montant: event.target.value }))} />
              </Field>
              <Field label="Date de paiement">
                <input style={s.input} type="date" value={manualForm.date_paiement} onChange={(event) => setManualForm((current) => ({ ...current, date_paiement: event.target.value }))} />
              </Field>
              <Field label="Mode de paiement" full>
                <select style={s.select} value={manualForm.mode_paiement} onChange={(event) => setManualForm((current) => ({ ...current, mode_paiement: event.target.value }))}>
                  <option value="cash">Cash</option>
                  <option value="virement">Virement</option>
                  <option value="cheque">Chèque</option>
                </select>
              </Field>
            </div>
            <div style={s.modalActions}>
              <button style={s.secondaryButton} type="button" onClick={() => setManualModal({ open: false, charge: null })}>Annuler</button>
              <button style={s.primaryButton} type="button" onClick={submitManualPayment} disabled={Boolean(payingId) || (isFinanceOperator && (!manualForm.id_charge || !manualForm.id_utilisateur))}>
                {payingId ? 'Traitement...' : 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Field({ children, label, full = false }) {
  return (
    <label style={{ ...s.field, gridColumn: full ? '1 / -1' : 'auto' }}>
      <span style={s.label}>{label}</span>
      {children}
    </label>
  );
}

function PaymentStatusBadge({ status }) {
  const map = {
    pending: { label: 'En attente', background: '#fef3c7', color: '#b45309' },
    succeeded: { label: 'Réussi', background: '#dcfce7', color: '#166534' },
    failed: { label: 'Échoué', background: '#fee2e2', color: '#b91c1c' },
    refunded: { label: 'Remboursé', background: '#e0e7ff', color: '#4338ca' },
  };
  const tone = map[status] || map.pending;
  return <span style={{ ...s.badge, background: tone.background, color: tone.color }}>{tone.label}</span>;
}

function formatMoney(value) {
  return `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))} DH`;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('fr-FR') : '-';
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString('fr-FR') : '-';
}

const s = {
  page: { maxWidth: 1280, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif", display: 'grid', gap: 20 },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' },
  title: { margin: 0, fontSize: 24, fontWeight: 700, color: '#0f172a' },
  sub: { margin: '6px 0 0', color: '#64748b', fontSize: 14 },
  card: { background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', boxShadow: '0 12px 30px rgba(15,23,42,0.06)', overflow: 'hidden' },
  sectionHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  sectionTitle: { margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' },
  sectionMeta: { color: '#64748b', fontSize: 13 },
  filters: { display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  table: { width: '100%', borderCollapse: 'collapse' },
  thead: { background: '#f8fafc' },
  th: { padding: '12px 16px', textAlign: 'left', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', borderBottom: '1px solid #e5e7eb' },
  td: { padding: '14px 16px', borderBottom: '1px solid #f1f5f9', fontSize: 14, color: '#0f172a', verticalAlign: 'middle' },
  badge: { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600 },
  primaryButton: { background: 'linear-gradient(135deg,#1e3a5f,#2d6a9f)', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 16px', fontWeight: 600, cursor: 'pointer' },
  secondaryButton: { background: '#fff', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 10, padding: '9px 14px', fontWeight: 600, cursor: 'pointer' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 10, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box' },
  select: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 10, fontSize: 14, fontFamily: 'inherit', background: '#fff', boxSizing: 'border-box' },
  chargeGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16, padding: 20 },
  chargeCard: { border: '1px solid #e5e7eb', borderRadius: 14, padding: 16, display: 'grid', gap: 8, background: '#fcfdff' },
  chargeCardTitle: { fontSize: 16, fontWeight: 700, color: '#0f172a' },
  chargeMeta: { fontSize: 13, color: '#64748b' },
  amount: { fontSize: 22, fontWeight: 700, color: '#1d4ed8' },
  inlineActions: { display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 },
  placeholder: { padding: 24, color: '#94a3b8' },
  emptyCell: { padding: 40, textAlign: 'center', color: '#94a3b8' },
  muted: { color: '#94a3b8', fontSize: 13 },
  errorBanner: { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '12px 14px', borderRadius: 12 },
  successBanner: { background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '12px 14px', borderRadius: 12 },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 40 },
  modal: { width: 'min(520px, 100%)', background: '#fff', borderRadius: 18, boxShadow: '0 30px 60px rgba(15,23,42,0.18)', overflow: 'hidden' },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 16, padding: 20 },
  field: { display: 'grid', gap: 8 },
  label: { fontSize: 13, fontWeight: 600, color: '#334155' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: 10, padding: 20, borderTop: '1px solid #e5e7eb' },
  closeButton: { border: 'none', background: 'transparent', fontSize: 26, lineHeight: 1, cursor: 'pointer', color: '#64748b' },
};
