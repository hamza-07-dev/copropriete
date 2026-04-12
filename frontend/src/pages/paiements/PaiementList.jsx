import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getCharges } from '../../services/chargeService';
import {
  capturePayPalOrder,
  confirmManualPaiement,
  createPaiement,
  createPayPalOrder,
  getFinancePayers,
  getPaiements,
  getPayPalConfig,
  rejectManualPaiement,
} from '../../services/paiementService';
import { downloadDocument } from '../../services/documentService';

const INITIAL_FILTERS = {
  payment_status: '',
  mode_paiement: '',
  search: '',
};

const MANUAL_METHODS = ['cash', 'virement', 'cheque', 'prelevement_auto'];

export default function PaiementList() {
  const { user } = useAuth();
  const canAccess = user?.role && user.role !== 'prestataire';
  const isResident = user?.role === 'locataire' || user?.role === 'proprietaire';
  const isFinanceOperator = user?.role === 'admin' || user?.role === 'comptable';
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [payments, setPayments] = useState([]);
  const [charges, setCharges] = useState([]);
  const [users, setUsers] = useState([]);
  const [paypalConfig, setPaypalConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [manualModal, setManualModal] = useState({ open: false, charge: null });
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
  const [manualErrors, setManualErrors] = useState({});
  const [manualForm, setManualForm] = useState({
    id_charge: '',
    id_utilisateur: '',
    montant: '',
    date_paiement: new Date().toISOString().slice(0, 10),
    mode_paiement: 'virement',
    reference: '',
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [paymentRes, chargeRes, usersRes, paypalRes] = await Promise.all([
        getPaiements({ ...filters, per_page: 100 }),
        getCharges({ per_page: 100 }),
        isFinanceOperator ? getFinancePayers() : Promise.resolve({ data: { data: [] } }),
        isResident ? getPayPalConfig() : Promise.resolve({ data: { data: null } }),
      ]);

      setPayments(paymentRes.data.data?.data || []);
      setCharges(chargeRes.data.data?.data || []);
      setUsers(usersRes.data?.data || []);
      setPaypalConfig(paypalRes.data?.data || null);
    } catch {
      setError('Impossible de charger les donnees de facturation.');
    } finally {
      setLoading(false);
    }
  }, [filters, isFinanceOperator, isResident]);

  useEffect(() => {
    if (canAccess) {
      load();
    }
  }, [canAccess, load]);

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

  const selectedManualCharge = useMemo(() => {
    const chargeId = manualModal.charge?.id_charge || manualForm.id_charge;
    return charges.find((charge) => String(charge.id_charge) === String(chargeId)) || manualModal.charge;
  }, [charges, manualForm.id_charge, manualModal.charge]);

  const eligiblePayers = useMemo(() => {
    if (!isFinanceOperator) return [];
    if (!selectedManualCharge) return users;

    if (selectedManualCharge.user_id) {
      return users.filter((candidate) => Number(candidate.id) === Number(selectedManualCharge.user_id));
    }

    return users;
  }, [isFinanceOperator, selectedManualCharge, users]);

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
        payment.payment_status,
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
    setSelectedPaymentMethod('');
    setManualErrors({});
    setManualForm({
      id_charge: String(charge.id_charge),
      id_utilisateur: '',
      montant: charge.remainingAmount.toFixed(2),
      date_paiement: new Date().toISOString().slice(0, 10),
      mode_paiement: 'virement',
      reference: '',
      notes: '',
    });
  };

  const openOperatorManualPayment = () => {
    setManualModal({ open: true, charge: null });
    setSelectedPaymentMethod('virement');
    setManualErrors({});
    setManualForm({
      id_charge: '',
      id_utilisateur: '',
      montant: '',
      date_paiement: new Date().toISOString().slice(0, 10),
      mode_paiement: 'virement',
      reference: '',
      notes: '',
    });
  };

  const handleManualChargeChange = (chargeId) => {
    const selectedCharge = charges.find((charge) => String(charge.id_charge) === String(chargeId));
    const paid = selectedCharge ? Number(paidByCharge.get(selectedCharge.id_charge) || 0) : 0;
    const remaining = selectedCharge ? Math.max(0, Number(selectedCharge.montant || 0) - paid) : '';
    const forcedPayerId = selectedCharge?.user_id ? String(selectedCharge.user_id) : '';

    setManualForm((current) => ({
      ...current,
      id_charge: chargeId,
      montant: selectedCharge ? remaining.toFixed(2) : current.montant,
      id_utilisateur: forcedPayerId || current.id_utilisateur,
    }));
    setManualErrors({});
  };

  const submitManualPayment = async () => {
    const chargeId = manualModal.charge?.id_charge || Number(manualForm.id_charge);
    const method = selectedPaymentMethod && selectedPaymentMethod !== 'paypal'
      ? selectedPaymentMethod
      : manualForm.mode_paiement;
    const nextErrors = validateManualForm({
      chargeId,
      method,
      manualForm,
      isFinanceOperator,
    });

    if (Object.keys(nextErrors).length) {
      setManualErrors(nextErrors);
      setError(Object.values(nextErrors)[0]);
      return;
    }

    setPayingId(chargeId);
    setError('');
    setSuccess('');
    setManualErrors({});

    const payload = {
      montant: Number(manualForm.montant),
      date_paiement: manualForm.date_paiement || null,
      mode_paiement: method,
      id_charge: Number(chargeId),
      reference: manualForm.reference.trim() || null,
      notes: manualForm.notes.trim() || null,
      ...(isFinanceOperator ? { id_utilisateur: Number(manualForm.id_utilisateur) } : {}),
    };

    try {
      console.info('[Paiements] declaration payload', payload);
      await createPaiement(payload);

      setManualModal({ open: false, charge: null });
      setManualErrors({});
      setSuccess('Paiement declare. Il sera comptabilise apres validation comptable.');
      await load();
    } catch (err) {
      const parsed = paymentErrorDetails(err);
      setManualErrors(parsed.fields);
      setError(parsed.message);
    } finally {
      setPayingId(null);
    }
  };

  const handleConfirmManual = async (payment) => {
    setReviewingId(payment.id_paiement);
    setError('');
    setSuccess('');

    try {
      await confirmManualPaiement(payment.id_paiement);
      setSuccess('Paiement manuel valide.');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de valider ce paiement.');
    } finally {
      setReviewingId(null);
    }
  };

  const handleRejectManual = async (payment) => {
    const notes = window.prompt('Motif du rejet (optionnel)') || '';
    setReviewingId(payment.id_paiement);
    setError('');
    setSuccess('');

    try {
      await rejectManualPaiement(payment.id_paiement, { notes });
      setSuccess('Paiement manuel rejete.');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de rejeter ce paiement.');
    } finally {
      setReviewingId(null);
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
      setError('Impossible de telecharger le recu.');
    }
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Paiements</h1>
          <p style={s.sub}>
            {isFinanceOperator
              ? 'Espace comptable pour enregistrer, controler et suivre les reglements.'
              : 'Payez vos charges par PayPal ou declarez un reglement manuel.'}
          </p>
        </div>
        {isFinanceOperator ? (
          <button style={s.primaryButton} type="button" onClick={openOperatorManualPayment}>
            Declarer un paiement
          </button>
        ) : null}
      </div>

      {error ? <div style={s.errorBanner}>{error}</div> : null}
      {success ? <div style={s.successBanner}>{success}</div> : null}

      {isResident ? (
        <div style={s.card}>
          <div style={s.sectionHeader}>
            <h2 style={s.sectionTitle}>Charges a payer</h2>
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
                  <div style={s.chargeMeta}>Echeance: {formatDate(charge.due_date)}</div>
                  <button style={s.primaryButton} type="button" onClick={() => openManualPayment(charge)} disabled={payingId === charge.id_charge}>
                    Choisir un mode de paiement
                  </button>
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
            <option value="pending_manual_validation">En attente de validation</option>
            <option value="pending_online">En attente PayPal</option>
            <option value="succeeded">Valide</option>
            <option value="failed">Echoue</option>
            <option value="rejected">Rejete</option>
            <option value="refunded">Rembourse</option>
          </select>
          <select style={s.select} value={filters.mode_paiement} onChange={(event) => setFilters((current) => ({ ...current, mode_paiement: event.target.value }))}>
            <option value="">Tous modes</option>
            <option value="paypal">PayPal</option>
            <option value="virement">Virement</option>
            <option value="cheque">Cheque</option>
            <option value="cash">Especes</option>
            <option value="prelevement_auto">Prelevement automatique</option>
          </select>
        </div>

        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>Reference</th>
              <th style={s.th}>Charge</th>
              <th style={s.th}>Payeur</th>
              <th style={s.th}>Montant</th>
              <th style={s.th}>Mode</th>
              <th style={s.th}>Statut</th>
              <th style={s.th}>Valide par</th>
              <th style={s.th}>Date</th>
              <th style={s.th}>Recu</th>
              {isFinanceOperator ? <th style={s.th}>Action</th> : null}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td style={s.emptyCell} colSpan={isFinanceOperator ? 10 : 9}>Chargement...</td></tr>
            ) : filteredPayments.length ? (
              filteredPayments.map((payment) => (
                <tr key={payment.id_paiement}>
                  <td style={s.td}>{payment.reference || `PAY-${payment.id_paiement}`}</td>
                  <td style={s.td}>{payment.charge?.libelle || '-'}</td>
                  <td style={s.td}>{payment.utilisateur?.name || '-'}</td>
                  <td style={s.td}>{formatMoney(payment.montant)}</td>
                  <td style={s.td}>{methodLabel(payment.mode_paiement)}</td>
                  <td style={s.td}><PaymentStatusBadge status={payment.payment_status} /></td>
                  <td style={s.td}>{payment.validated_by?.name || payment.validatedBy?.name || '-'}</td>
                  <td style={s.td}>{formatDateTime(payment.paid_at || payment.validated_at || payment.created_at)}</td>
                  <td style={s.td}>
                    {payment.receipt_document_id || payment.receipt_document ? (
                      <button style={s.secondaryButton} type="button" onClick={() => handleReceiptDownload(payment)}>
                        Telecharger
                      </button>
                    ) : (
                      <span style={s.muted}>Indisponible</span>
                    )}
                  </td>
                  {isFinanceOperator ? (
                    <td style={s.td}>
                      {MANUAL_METHODS.includes(payment.mode_paiement) && payment.payment_status === 'pending_manual_validation' ? (
                        <div style={s.inlineActions}>
                          <button style={s.primaryButton} type="button" onClick={() => handleConfirmManual(payment)} disabled={reviewingId === payment.id_paiement}>
                            Valider
                          </button>
                          <button style={s.dangerButton} type="button" onClick={() => handleRejectManual(payment)} disabled={reviewingId === payment.id_paiement}>
                            Rejeter
                          </button>
                        </div>
                      ) : (
                        <span style={s.muted}>-</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))
            ) : (
              <tr>
                <td style={s.emptyCell} colSpan={isFinanceOperator ? 10 : 9}>Aucun paiement</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {manualModal.open ? (
        <div style={s.overlay} onClick={() => { setManualModal({ open: false, charge: null }); setManualErrors({}); }}>
          <div style={s.modal} onClick={(event) => event.stopPropagation()}>
            <div style={s.sectionHeader}>
              <h3 style={s.sectionTitle}>{isFinanceOperator ? 'Declaration de paiement' : 'Choisir un mode de paiement'}</h3>
              <button style={s.closeButton} type="button" onClick={() => { setManualModal({ open: false, charge: null }); setManualErrors({}); }}>x</button>
            </div>
            {manualErrors.general ? <div style={s.modalError}>{manualErrors.general}</div> : null}
            {!isFinanceOperator ? (
              <div style={s.methodGrid}>
                <button style={methodButtonStyle(selectedPaymentMethod === 'paypal')} type="button" onClick={() => setSelectedPaymentMethod('paypal')}>
                  <span style={s.methodTitle}>Payer avec PayPal</span>
                  <span style={s.methodText}>Paiement en ligne confirme automatiquement.</span>
                </button>
                <button style={methodButtonStyle(selectedPaymentMethod === 'virement')} type="button" onClick={() => setSelectedPaymentMethod('virement')}>
                  <span style={s.methodTitle}>Declarer un virement</span>
                  <span style={s.methodText}>Validation comptable requise.</span>
                </button>
                <button style={methodButtonStyle(selectedPaymentMethod === 'cheque')} type="button" onClick={() => setSelectedPaymentMethod('cheque')}>
                  <span style={s.methodTitle}>Declarer un paiement par cheque</span>
                  <span style={s.methodText}>Validation comptable requise.</span>
                </button>
                <button style={methodButtonStyle(selectedPaymentMethod === 'cash')} type="button" onClick={() => setSelectedPaymentMethod('cash')}>
                  <span style={s.methodTitle}>Declarer un paiement en especes</span>
                  <span style={s.methodText}>Validation comptable requise.</span>
                </button>
              </div>
            ) : null}
            {!isFinanceOperator && !selectedPaymentMethod ? (
              <div style={s.placeholder}>Selectionnez PayPal, virement, cheque ou especes.</div>
            ) : null}
            {!isFinanceOperator && selectedPaymentMethod === 'paypal' ? (
              <div style={s.paypalModalArea}>
                <PayPalButtons
                  charge={manualModal.charge}
                  config={paypalConfig}
                  disabled={payingId === manualModal.charge?.id_charge}
                  onStart={() => {
                    setPayingId(manualModal.charge?.id_charge);
                    setError('');
                    setSuccess('');
                  }}
                  onDone={async () => {
                    setManualModal({ open: false, charge: null });
                    setSelectedPaymentMethod('');
                    setSuccess('Paiement PayPal confirme.');
                    setPayingId(null);
                    await load();
                  }}
                  onError={(message) => {
                    setError(message);
                    setPayingId(null);
                  }}
                />
              </div>
            ) : null}
            {(isFinanceOperator || (selectedPaymentMethod && selectedPaymentMethod !== 'paypal')) ? (
              <>
                <div style={s.formGrid}>
                  {isFinanceOperator ? (
                    <>
                      <Field label="Charge" full>
                        <select style={s.select} value={manualForm.id_charge} onChange={(event) => handleManualChargeChange(event.target.value)}>
                          <option value="">Selectionner une charge</option>
                          {charges.map((charge) => (
                            <option key={charge.id_charge} value={charge.id_charge}>
                              {charge.libelle} - {formatMoney(charge.montant)}
                            </option>
                          ))}
                        </select>
                        {manualErrors.id_charge ? <small style={s.fieldError}>{manualErrors.id_charge}</small> : null}
                      </Field>
                      <Field label="Payeur" full>
                        <select style={s.select} value={manualForm.id_utilisateur} onChange={(event) => setManualForm((current) => ({ ...current, id_utilisateur: event.target.value }))}>
                          <option value="">Selectionner un coproprietaire / payeur</option>
                          {eligiblePayers
                            .filter((candidate) => ['proprietaire', 'copropriétaire', 'locataire'].includes(candidate.role))
                            .map((candidate) => (
                              <option key={candidate.id} value={candidate.id}>
                                {candidate.name} - {candidate.email}
                              </option>
                            ))}
                        </select>
                        {selectedManualCharge?.user_id ? <span style={s.actionHint}>Payeur impose par la charge selectionnee.</span> : null}
                        {manualErrors.id_utilisateur ? <small style={s.fieldError}>{manualErrors.id_utilisateur}</small> : null}
                      </Field>
                    </>
                  ) : null}
                  <Field label="Montant">
                    <input style={s.input} type="number" min="0" step="0.01" value={manualForm.montant} onChange={(event) => setManualForm((current) => ({ ...current, montant: event.target.value }))} />
                    {manualErrors.montant ? <small style={s.fieldError}>{manualErrors.montant}</small> : null}
                  </Field>
                  <Field label="Date de declaration">
                    <input style={s.input} type="date" value={manualForm.date_paiement} onChange={(event) => setManualForm((current) => ({ ...current, date_paiement: event.target.value }))} />
                    {manualErrors.date_paiement ? <small style={s.fieldError}>{manualErrors.date_paiement}</small> : null}
                  </Field>
                  {isFinanceOperator ? (
                    <Field label="Mode de paiement" full>
                      <select style={s.select} value={manualForm.mode_paiement} onChange={(event) => setManualForm((current) => ({ ...current, mode_paiement: event.target.value }))}>
                        <option value="cash">Especes</option>
                        <option value="virement">Virement</option>
                        <option value="cheque">Cheque</option>
                      </select>
                      {manualErrors.mode_paiement ? <small style={s.fieldError}>{manualErrors.mode_paiement}</small> : null}
                    </Field>
                  ) : (
                    <Field label="Mode de paiement" full>
                      <div style={s.selectedMethod}>{methodLabel(selectedPaymentMethod)}</div>
                    </Field>
                  )}
                  <Field label="Reference" full>
                    <input style={s.input} value={manualForm.reference} onChange={(event) => setManualForm((current) => ({ ...current, reference: event.target.value }))} placeholder="Numero de virement, cheque ou note de caisse" />
                    {manualErrors.reference ? <small style={s.fieldError}>{manualErrors.reference}</small> : null}
                  </Field>
                  <Field label="Note" full>
                    <textarea style={s.textarea} value={manualForm.notes} onChange={(event) => setManualForm((current) => ({ ...current, notes: event.target.value }))} rows={3} />
                    {manualErrors.notes ? <small style={s.fieldError}>{manualErrors.notes}</small> : null}
                  </Field>
                </div>
                <div style={s.modalActions}>
                  <button style={s.secondaryButton} type="button" onClick={() => { setManualModal({ open: false, charge: null }); setManualErrors({}); }}>Annuler</button>
                  <button style={s.primaryButton} type="button" onClick={submitManualPayment} disabled={Boolean(payingId) || (isFinanceOperator && (!manualForm.id_charge || !manualForm.id_utilisateur))}>
                    {payingId ? 'Traitement...' : 'Declarer'}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PayPalButtons({ charge, config, disabled, onStart, onDone, onError }) {
  const containerRef = useRef(null);
  const callbacksRef = useRef({ onStart, onDone, onError });
  const [sdkError, setSdkError] = useState('');
  const unavailableMessage = config?.message || 'Configuration PayPal incomplete.';
  const isAvailable = Boolean(config?.available && config?.client_id);
  const clientId = config?.client_id || '';
  const currency = config?.currency || 'USD';

  useEffect(() => {
    callbacksRef.current = { onStart, onDone, onError };
  }, [onStart, onDone, onError]);

  useEffect(() => {
    const container = containerRef.current;
    if (!isAvailable || !container || !charge?.id_charge) return undefined;

    let cancelled = false;
    const scriptId = 'paypal-js-sdk';
    const sdkUrl = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=${encodeURIComponent(currency)}&intent=capture&components=buttons`;
    const logContext = {
      chargeId: charge.id_charge,
      clientId: maskClientId(clientId),
      currency,
      mode: config?.mode || 'sandbox',
      sdkUrl: sdkUrl.replace(encodeURIComponent(clientId), maskClientId(clientId)),
    };

    setSdkError('');
    console.info('[PayPal] config payload', { ...config, client_id: maskClientId(clientId) });
    console.info('[PayPal] SDK load start', logContext);

    const handleWindowError = (event) => {
      const filename = event.filename || '';
      const isPayPalError = filename.includes('paypal.com') || event.message === 'Script error.';

      if (!isPayPalError) return;

      const message = `Erreur PayPal JS SDK: ${event.message || 'Script error'} (${filename || 'origine externe'}).`;
      console.error('[PayPal] window error', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error,
        context: logContext,
      });
      setSdkError(message);
      callbacksRef.current.onError(message);
      event.preventDefault();
    };

    const handleUnhandledRejection = (event) => {
      console.error('[PayPal] unhandled rejection', event.reason);
      const message = event.reason?.message || 'Erreur PayPal inattendue.';
      setSdkError(message);
      callbacksRef.current.onError(message);
    };

    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    const loadScript = () => new Promise((resolve, reject) => {
      if (window.paypal && window.paypal.Buttons && window.__paypalSdkSrc === sdkUrl) {
        console.info('[PayPal] SDK already loaded');
        resolve();
        return;
      }

      const existing = document.getElementById(scriptId);
      if (existing) {
        existing.remove();
        try {
          delete window.paypal;
        } catch {
          window.paypal = undefined;
        }
      }

      const script = document.createElement('script');
      script.id = scriptId;
      script.src = sdkUrl;
      script.async = true;
      script.onload = () => {
        window.__paypalSdkSrc = sdkUrl;
        console.info('[PayPal] SDK script loaded', logContext);
        resolve();
      };
      script.onerror = () => reject(new Error(`PayPal SDK script failed: ${sdkUrl}`));
      document.body.appendChild(script);
    });

    loadScript()
      .then(() => {
        if (cancelled || !container || !window.paypal) return;

        container.innerHTML = '';
        const buttons = window.paypal.Buttons({
          style: { layout: 'horizontal', height: 40, tagline: false },
          createOrder: async () => {
            try {
              callbacksRef.current.onStart();
              console.info('[PayPal] create-order request', { chargeId: charge.id_charge });
              const { data } = await createPayPalOrder(charge.id_charge);
              console.info('[PayPal] create-order response', data);

              if (!data?.data?.order_id) {
                throw new Error('Le backend n a pas retourne order_id.');
              }

              return data.data.order_id;
            } catch (error) {
              const message = paypalErrorMessage(error, 'Impossible de creer l ordre PayPal.');
              console.error('[PayPal] create-order failed', error);
              setSdkError(message);
              callbacksRef.current.onError(message);
              throw error;
            }
          },
          onApprove: async (approvalData) => {
            try {
              console.info('[PayPal] approval data', approvalData);
              const response = await capturePayPalOrder(approvalData.orderID);
              console.info('[PayPal] capture-order response', response.data);
              await callbacksRef.current.onDone();
            } catch (error) {
              const message = paypalErrorMessage(error, 'Impossible de capturer le paiement PayPal.');
              console.error('[PayPal] capture-order failed', error);
              setSdkError(message);
              callbacksRef.current.onError(message);
            }
          },
          onCancel: () => {
            console.info('[PayPal] payment cancelled');
            callbacksRef.current.onError('Paiement PayPal annule.');
          },
          onError: (error) => {
            const message = paypalErrorMessage(error, 'Impossible de finaliser le paiement PayPal.');
            console.error('[PayPal] Buttons onError', error);
            setSdkError(message);
            callbacksRef.current.onError(message);
          },
        });

        if (!buttons.isEligible()) {
          throw new Error('Les boutons PayPal ne sont pas eligibles pour cette configuration.');
        }

        return buttons.render(container);
      })
      .catch((error) => {
        const message = paypalErrorMessage(error, `Impossible de charger PayPal JS SDK. Verifiez PAYPAL_CLIENT_ID sandbox, PAYPAL_CURRENCY et l acces a www.paypal.com. Client utilise: ${maskClientId(clientId)}.`);
        console.error('[PayPal] SDK render/load failed', error, logContext);
        setSdkError(message);
        callbacksRef.current.onError(message);
      });

    return () => {
      cancelled = true;
      container.innerHTML = '';
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [charge?.id_charge, clientId, config, currency, isAvailable]);

  if (!isAvailable) {
    return (
      <div style={s.paypalUnavailableBox}>
        <button style={{ ...s.primaryButton, ...s.disabledButton }} type="button" disabled title={unavailableMessage}>
          Payer avec PayPal
        </button>
        <span style={s.actionHint}>{unavailableMessage}</span>
        {config?.missing?.length ? (
          <span style={s.actionHint}>Variables manquantes: {config.missing.join(', ')}</span>
        ) : null}
      </div>
    );
  }

  return (
    <div style={s.paypalAction}>
      <div style={s.actionLabel}>Payer avec PayPal</div>
      <div ref={containerRef} style={s.paypalBox} />
      {sdkError ? <span style={s.paypalError}>{sdkError}</span> : null}
      {disabled ? <span style={s.actionHint}>Traitement PayPal en cours...</span> : null}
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

function methodButtonStyle(active) {
  return {
    ...s.methodButton,
    ...(active ? s.methodButtonActive : {}),
  };
}

function PaymentStatusBadge({ status }) {
  const map = {
    pending_manual_validation: { label: 'En attente de validation', background: '#fef3c7', color: '#b45309' },
    pending_online: { label: 'En attente PayPal', background: '#e0f2fe', color: '#0369a1' },
    succeeded: { label: 'Valide', background: '#dcfce7', color: '#166534' },
    failed: { label: 'Echoue', background: '#fee2e2', color: '#b91c1c' },
    rejected: { label: 'Rejete', background: '#fee2e2', color: '#b91c1c' },
    refunded: { label: 'Rembourse', background: '#e0e7ff', color: '#4338ca' },
  };
  const tone = map[status] || map.pending_manual_validation;
  return <span style={{ ...s.badge, background: tone.background, color: tone.color }}>{tone.label}</span>;
}

function methodLabel(method) {
  return {
    paypal: 'PayPal',
    cash: 'Especes',
    virement: 'Virement',
    cheque: 'Cheque',
    prelevement_auto: 'Prelevement automatique',
  }[method] || method || '-';
}

function maskClientId(clientId) {
  if (!clientId) return 'absent';
  if (clientId.length <= 10) return 'fourni';
  return `${clientId.slice(0, 6)}...${clientId.slice(-4)}`;
}

function paypalErrorMessage(error, fallback) {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.data?.error) return error.response.data.error;
  if (error.message) return `${fallback} Detail: ${error.message}`;
  return fallback;
}

function validateManualForm({ chargeId, method, manualForm, isFinanceOperator }) {
  const errors = {};

  if (!chargeId) {
    errors.id_charge = 'Selectionnez une charge.';
  }

  if (isFinanceOperator && !manualForm.id_utilisateur) {
    errors.id_utilisateur = 'Selectionnez le payeur.';
  }

  if (!manualForm.montant || Number(manualForm.montant) <= 0) {
    errors.montant = 'Le montant doit etre superieur a 0.';
  }

  if (!manualForm.date_paiement) {
    errors.date_paiement = 'La date de declaration est obligatoire.';
  }

  if (!['cash', 'virement', 'cheque'].includes(method)) {
    errors.mode_paiement = 'Selectionnez especes, virement ou cheque.';
  }

  return errors;
}

function paymentErrorDetails(error) {
  const data = error?.response?.data;
  const fields = {};

  if (data?.errors) {
    Object.entries(data.errors).forEach(([field, messages]) => {
      fields[field] = Array.isArray(messages) ? messages.join(' ') : String(messages);
    });
  }

  if (data?.message && data.message !== 'The given data was invalid.') {
    fields.general = data.message;
  }

  const message = fields.general || Object.values(fields)[0] || data?.message || 'Impossible de declarer le paiement.';

  return { fields, message };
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
  card: { background: '#fff', borderRadius: 8, border: '1px solid #e5e7eb', boxShadow: '0 12px 30px rgba(15,23,42,0.06)', overflow: 'hidden' },
  sectionHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  sectionTitle: { margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' },
  sectionMeta: { color: '#64748b', fontSize: 13 },
  filters: { display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  table: { width: '100%', borderCollapse: 'collapse' },
  thead: { background: '#f8fafc' },
  th: { padding: '12px 16px', textAlign: 'left', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0, color: '#64748b', borderBottom: '1px solid #e5e7eb' },
  td: { padding: '14px 16px', borderBottom: '1px solid #f1f5f9', fontSize: 14, color: '#0f172a', verticalAlign: 'middle' },
  badge: { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600 },
  primaryButton: { background: '#1f6f8b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 16px', fontWeight: 600, cursor: 'pointer' },
  secondaryButton: { background: '#fff', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 14px', fontWeight: 600, cursor: 'pointer' },
  dangerButton: { background: '#fff', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: 8, padding: '9px 14px', fontWeight: 600, cursor: 'pointer' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box' },
  select: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', background: '#fff', boxSizing: 'border-box' },
  textarea: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' },
  chargeGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16, padding: 20 },
  chargeCard: { border: '1px solid #e5e7eb', borderRadius: 8, padding: 16, display: 'grid', gap: 10, background: '#fcfdff' },
  chargeCardTitle: { fontSize: 16, fontWeight: 700, color: '#0f172a' },
  chargeMeta: { fontSize: 13, color: '#64748b' },
  amount: { fontSize: 22, fontWeight: 700, color: '#1f6f8b' },
  paymentActions: { display: 'grid', gap: 10, marginTop: 4 },
  inlineActions: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  paypalAction: { display: 'grid', gap: 6 },
  paypalBox: { minHeight: 42, maxWidth: 260 },
  paypalUnavailableBox: { display: 'grid', gap: 6 },
  paypalError: { color: '#b91c1c', fontSize: 12, lineHeight: 1.4 },
  actionLabel: { fontSize: 13, fontWeight: 700, color: '#334155' },
  actionHint: { color: '#64748b', fontSize: 12, lineHeight: 1.4 },
  disabledButton: { opacity: 0.55, cursor: 'not-allowed' },
  placeholder: { padding: 24, color: '#94a3b8' },
  emptyCell: { padding: 40, textAlign: 'center', color: '#94a3b8' },
  muted: { color: '#94a3b8', fontSize: 13 },
  errorBanner: { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '12px 14px', borderRadius: 8 },
  successBanner: { background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '12px 14px', borderRadius: 8 },
  modalError: { margin: '0 20px 12px', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '10px 12px', borderRadius: 8, fontSize: 13 },
  fieldError: { color: '#b91c1c', fontSize: 12, lineHeight: 1.4 },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 40 },
  modal: { width: 'min(560px, 100%)', background: '#fff', borderRadius: 8, boxShadow: '0 30px 60px rgba(15,23,42,0.18)', overflow: 'hidden' },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 16, padding: 20 },
  methodGrid: { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  methodButton: { border: '1px solid #dbe3ef', borderRadius: 8, background: '#fff', padding: 14, display: 'grid', gap: 6, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' },
  methodButtonActive: { borderColor: '#1f6f8b', boxShadow: '0 0 0 2px rgba(31,111,139,0.12)' },
  methodTitle: { fontSize: 14, fontWeight: 700, color: '#0f172a' },
  methodText: { fontSize: 12, color: '#64748b', lineHeight: 1.4 },
  field: { display: 'grid', gap: 8 },
  label: { fontSize: 13, fontWeight: 600, color: '#334155' },
  selectedMethod: { padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 8, background: '#f8fafc', fontSize: 14, color: '#0f172a', fontWeight: 600 },
  paypalModalArea: { padding: 20 },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: 10, padding: 20, borderTop: '1px solid #e5e7eb' },
  closeButton: { border: 'none', background: 'transparent', fontSize: 24, lineHeight: 1, cursor: 'pointer', color: '#64748b' },
};
