import { useCallback, useEffect, useMemo, useState } from 'react';
import { createCharge, deleteCharge, getCharges, updateCharge } from '../../services/chargeService';
import { getImmeubles } from '../../services/immeubleService';
import { getLots } from '../../services/lotService';
import { getBudgets } from '../../services/budgetService';
import { useAuth } from '../../context/AuthContext';

const INITIAL_FILTERS = {
  status: '',
  charge_kind: '',
  category: '',
  immeuble_id: '',
  lot_id: '',
  period_label: '',
  search: '',
};

const INITIAL_FORM = {
  libelle: '',
  montant: '',
  description: '',
  id_immeuble: '',
  lot_id: '',
  budget_id: '',
  due_date: '',
  date_charge: new Date().toISOString().slice(0, 10),
  charge_kind: 'variable',
  charge_type: 'courante',
  category: 'other',
  status: 'published',
  period_label: '',
  notes: '',
};

const CATEGORY_OPTIONS = [
  { value: 'water', label: 'Eau' },
  { value: 'electricity', label: 'Électricité' },
  { value: 'parking', label: 'Parking' },
  { value: 'internet', label: 'Internet' },
  { value: 'syndic', label: 'Syndic' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'repair', label: 'Réparation' },
  { value: 'other', label: 'Autre' },
];

const CATEGORY_LABELS = CATEGORY_OPTIONS.reduce((labels, option) => {
  labels[option.value] = option.label;
  return labels;
}, {});

const CHARGE_KIND_LABELS = {
  fixed: 'Fixe',
  variable: 'Variable',
  exceptional: 'Exceptionnelle',
  courant: 'Courant',
  travaux: 'Travaux',
};

const CHARGE_TYPE_LABELS = {
  courante: 'Courante',
  exceptionnelle: 'Exceptionnelle',
};

const TYPE_LABELS = {
  courant: 'Budget courant',
  travaux: 'Budget travaux',
};

export default function ChargeList() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'comptable';
  const canDelete = canManage;
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [charges, setCharges] = useState([]);
  const [immeubles, setImmeubles] = useState([]);
  const [lots, setLots] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [chargeRes, immeubleRes, lotRes, budgetRes] = await Promise.all([
        getCharges({ ...filters, per_page: 100 }),
        getImmeubles(1),
        getLots(1),
        canManage ? getBudgets({ per_page: 200 }) : Promise.resolve({ data: { data: { data: [] } } }),
      ]);

      setCharges(chargeRes.data.data?.data || []);
      setImmeubles(immeubleRes.data.data?.data || []);
      setLots(lotRes.data.data?.data || []);
      setBudgets(budgetRes.data.data?.data || []);
    } catch (err) {
      const apiMessage = err.response?.data?.message;
      setError(apiMessage ? `Impossible de charger les charges : ${apiMessage}` : 'Impossible de charger les charges.');
    } finally {
      setLoading(false);
    }
  }, [filters, canManage]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleCharges = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    if (!query) return charges;

    return charges.filter((charge) => {
      const haystack = [
        charge.libelle,
        charge.category,
        CATEGORY_LABELS[charge.category],
        charge.charge_kind,
        CHARGE_KIND_LABELS[charge.charge_kind],
        charge.description,
        charge.notes,
        charge.immeuble?.nom,
        charge.lot?.numero_lot,
        charge.budget?.year,
        charge.charge_type,
        charge.period_label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [charges, filters.search]);

  const filteredLots = useMemo(() => {
    if (!form.id_immeuble) return lots;
    return lots.filter((lot) => String(lot.id_immeuble) === String(form.id_immeuble));
  }, [form.id_immeuble, lots]);

  const filteredBudgets = useMemo(() => {
    if (!form.id_immeuble) return budgets;
    return budgets.filter((budget) => String(budget.immeuble_id) === String(form.id_immeuble));
  }, [budgets, form.id_immeuble]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (charge) => {
    setEditing(charge);
    setForm({
      libelle: charge.libelle || '',
      montant: charge.montant || '',
      description: charge.description || '',
      id_immeuble: String(charge.id_immeuble || ''),
      lot_id: charge.lot_id ? String(charge.lot_id) : '',
      budget_id: charge.budget_id ? String(charge.budget_id) : '',
      due_date: charge.due_date || '',
      date_charge: charge.date_charge || new Date().toISOString().slice(0, 10),
      charge_kind: charge.charge_kind || 'variable',
      charge_type: charge.charge_type || (charge.charge_kind === 'travaux' || charge.charge_kind === 'exceptional' ? 'exceptionnelle' : 'courante'),
      category: charge.category || 'other',
      status: charge.status || 'published',
      period_label: charge.period_label || '',
      notes: charge.notes || '',
    });
    setError('');
    setModalOpen(true);
  };

  const submit = async () => {
    setSaving(true);
    setError('');

    const payload = {
      libelle: form.libelle,
      montant: Number(form.montant),
      description: form.description?.trim() || '',
      id_immeuble: Number(form.id_immeuble),
      lot_id: form.lot_id ? Number(form.lot_id) : null,
      budget_id: form.budget_id ? Number(form.budget_id) : null,
      due_date: form.due_date || null,
      date_charge: form.date_charge,
      charge_kind: form.charge_kind,
      charge_type: form.charge_type,
      category: form.category,
      status: form.status,
      period_label: form.period_label || null,
      source_type: 'manual',
      notes: form.notes || null,
      type_charge: form.charge_kind,
      periode: form.period_label || null,
    };

    try {
      if (editing?.id_charge) {
        await updateCharge(editing.id_charge, payload);
        setSuccess('Charge mise à jour avec succès.');
      } else {
        await createCharge(payload);
        setSuccess('Charge créée avec succès.');
      }

      setModalOpen(false);
      setForm(INITIAL_FORM);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible d enregistrer cette charge.');
    } finally {
      setSaving(false);
    }
  };

  const removeCharge = async (charge) => {
    if (!window.confirm(`Supprimer ${charge.libelle} ?`)) return;

    try {
      await deleteCharge(charge.id_charge);
      setSuccess('Charge supprimée avec succès.');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de supprimer cette charge.');
    }
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Charges</h1>
          <p style={s.sub}>
            {canManage
              ? 'Espace comptable pour créer, suivre et ajuster les charges de copropriété.'
              : 'Consultation des charges de copropriété selon votre périmètre.'}
          </p>
        </div>
        {canManage ? (
          <button style={s.primaryButton} type="button" onClick={openCreate}>
            Nouvelle charge
          </button>
        ) : null}
      </div>

      {error ? <div style={s.errorBanner}>{error}</div> : null}
      {success ? <div style={s.successBanner}>{success}</div> : null}

      <div style={s.card}>
        <div style={s.filters}>
          <input style={s.input} placeholder="Rechercher une charge..." value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} />
          <select style={s.select} value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
            <option value="">Tous statuts</option>
            <option value="draft">Brouillon</option>
            <option value="published">Publiée</option>
            <option value="partially_paid">Partiellement payée</option>
            <option value="paid">Payée</option>
            <option value="overdue">En retard</option>
            <option value="cancelled">Annulée</option>
          </select>
          <select style={s.select} value={filters.charge_kind} onChange={(event) => setFilters((current) => ({ ...current, charge_kind: event.target.value }))}>
            <option value="">Tous types</option>
            <option value="fixed">Fixe</option>
            <option value="variable">Variable</option>
            <option value="exceptional">Exceptionnelle</option>
            <option value="courant">Courant</option>
            <option value="travaux">Travaux</option>
          </select>
          <select style={s.select} value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}>
            <option value="">Toutes catégories</option>
            {CATEGORY_OPTIONS.map((category) => (
              <option key={category.value} value={category.value}>{category.label}</option>
            ))}
          </select>
          <select style={s.select} value={filters.immeuble_id} onChange={(event) => setFilters((current) => ({ ...current, immeuble_id: event.target.value, lot_id: '' }))}>
            <option value="">Tous immeubles</option>
            {immeubles.map((immeuble) => (
              <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>
            ))}
          </select>
          <select style={s.select} value={filters.lot_id} onChange={(event) => setFilters((current) => ({ ...current, lot_id: event.target.value }))}>
            <option value="">Tous lots</option>
            {lots
              .filter((lot) => !filters.immeuble_id || String(lot.id_immeuble) === String(filters.immeuble_id))
              .map((lot) => (
                <option key={lot.id_lot} value={lot.id_lot}>{lot.numero_lot}</option>
              ))}
          </select>
          <input style={s.select} placeholder="Période (YYYY-MM)" value={filters.period_label} onChange={(event) => setFilters((current) => ({ ...current, period_label: event.target.value }))} />
        </div>

        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>Charge</th>
              <th style={s.th}>Montant</th>
              <th style={s.th}>Type</th>
              <th style={s.th}>Catégorie</th>
              <th style={s.th}>Budget</th>
              <th style={s.th}>Statut</th>
              <th style={s.th}>Immeuble / lot</th>
              <th style={s.th}>Période</th>
              <th style={s.th}>Échéance</th>
              {canManage ? <th style={s.th}>Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={index}>
                  <td style={s.td} colSpan={canManage ? 10 : 9}>Chargement...</td>
                </tr>
              ))
            ) : visibleCharges.length ? (
              visibleCharges.map((charge) => (
                <tr key={charge.id_charge}>
                  <td style={s.td}>
                    <div style={s.chargeName}>{charge.libelle}</div>
                    <div style={s.muted}>{charge.description || charge.notes || '-'}</div>
                  </td>
                  <td style={s.td}>{formatMoney(charge.montant)}</td>
                  <td style={s.td}>
                    <Badge label={formatChargeType(charge.charge_type) || formatChargeKind(charge.charge_kind)} tone="blue" />
                    <div style={s.muted}>{formatChargeKind(charge.charge_kind)}</div>
                  </td>
                  <td style={s.td}><Badge label={formatCategory(charge.category)} tone="gray" /></td>
                  <td style={s.td}>
                    {charge.budget ? `${charge.budget.year || ''} ${TYPE_LABELS[charge.budget.type] || charge.budget.type}`.trim() : '-'}
                  </td>
                  <td style={s.td}><StatusBadge status={charge.status} /></td>
                  <td style={s.td}>{charge.immeuble?.nom || '-'}{charge.lot?.numero_lot ? ` / ${charge.lot.numero_lot}` : ''}</td>
                  <td style={s.td}>{charge.period_label || '-'}</td>
                  <td style={s.td}>{formatDate(charge.due_date)}</td>
                  {canManage ? (
                    <td style={s.td}>
                      <div style={s.actions}>
                        <button style={s.secondaryButton} type="button" onClick={() => openEdit(charge)}>Modifier</button>
                        {canDelete ? <button style={s.dangerButton} type="button" onClick={() => removeCharge(charge)}>Supprimer</button> : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))
            ) : (
              <tr>
                <td style={s.emptyCell} colSpan={canManage ? 10 : 9}>Aucune charge</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen ? (
        <div style={s.overlay} onClick={() => !saving && setModalOpen(false)}>
          <div style={s.modal} onClick={(event) => event.stopPropagation()}>
            <div style={s.modalHeader}>
              <div>
                <h3 style={s.modalTitle}>{editing ? 'Modifier la charge' : 'Nouvelle charge'}</h3>
                <p style={s.modalSub}>Création manuelle d une charge compatible avec les champs étendus.</p>
              </div>
              <button style={s.closeButton} type="button" onClick={() => !saving && setModalOpen(false)}>×</button>
            </div>

            <div style={s.formGrid}>
              <Field label="Libellé"><input style={s.input} value={form.libelle} onChange={(event) => setForm((current) => ({ ...current, libelle: event.target.value }))} /></Field>
              <Field label="Montant"><input style={s.input} type="number" min="0" step="0.01" value={form.montant} onChange={(event) => setForm((current) => ({ ...current, montant: event.target.value }))} /></Field>
              <Field label="Immeuble">
                <select style={s.select} value={form.id_immeuble} onChange={(event) => setForm((current) => ({ ...current, id_immeuble: event.target.value, lot_id: '' }))}>
                  <option value="">Sélectionner</option>
                  {immeubles.map((immeuble) => <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>)}
                </select>
              </Field>
              <Field label="Lot">
                <select style={s.select} value={form.lot_id} onChange={(event) => setForm((current) => ({ ...current, lot_id: event.target.value }))}>
                  <option value="">Charge immeuble</option>
                  {filteredLots.map((lot) => <option key={lot.id_lot} value={lot.id_lot}>{lot.numero_lot}</option>)}
                </select>
              </Field>
              <Field label="Budget annuel">
                <select style={s.select} value={form.budget_id} onChange={(event) => setForm((current) => ({ ...current, budget_id: event.target.value }))}>
                  <option value="">Aucun budget</option>
                  {filteredBudgets.map((budget) => (
                    <option key={budget.id} value={budget.id}>
                      {budget.year || 'Sans année'} - {TYPE_LABELS[budget.type] || budget.type}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Nature">
                <select style={s.select} value={form.charge_type} onChange={(event) => setForm((current) => ({ ...current, charge_type: event.target.value }))}>
                  <option value="courante">Courante</option>
                  <option value="exceptionnelle">Exceptionnelle</option>
                </select>
              </Field>
              <Field label="Type historique">
                <select style={s.select} value={form.charge_kind} onChange={(event) => setForm((current) => ({ ...current, charge_kind: event.target.value }))}>
                  <option value="fixed">Fixe</option>
                  <option value="variable">Variable</option>
                  <option value="exceptional">Exceptionnelle</option>
                  <option value="courant">Courant</option>
                  <option value="travaux">Travaux</option>
                </select>
              </Field>
              <Field label="Catégorie">
                <select style={s.select} value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>
                  {CATEGORY_OPTIONS.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Date de charge"><input style={s.input} type="date" value={form.date_charge} onChange={(event) => setForm((current) => ({ ...current, date_charge: event.target.value }))} /></Field>
              <Field label="Échéance"><input style={s.input} type="date" value={form.due_date} onChange={(event) => setForm((current) => ({ ...current, due_date: event.target.value }))} /></Field>
              <Field label="Période"><input style={s.input} placeholder="YYYY-MM" value={form.period_label} onChange={(event) => setForm((current) => ({ ...current, period_label: event.target.value }))} /></Field>
              <Field label="Statut">
                <select style={s.select} value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
                  <option value="draft">Brouillon</option>
                  <option value="published">Publiée</option>
                  <option value="cancelled">Annulée</option>
                </select>
              </Field>
              <Field label="Description" full><textarea style={s.textarea} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></Field>
              <Field label="Notes" full><textarea style={s.textarea} value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} /></Field>
            </div>

            <div style={s.modalActions}>
              <button style={s.secondaryButton} type="button" onClick={() => setModalOpen(false)} disabled={saving}>Annuler</button>
              <button style={s.primaryButton} type="button" onClick={submit} disabled={saving}>{saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Créer'}</button>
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

function Badge({ label, tone }) {
  const tones = {
    blue: { background: '#eff6ff', color: '#2563eb' },
    gray: { background: '#f3f4f6', color: '#4b5563' },
  };

  return <span style={{ ...s.badge, ...(tones[tone] || tones.gray) }}>{label}</span>;
}

function formatCategory(value) {
  return CATEGORY_LABELS[value] || value || '-';
}

function formatChargeKind(value) {
  return CHARGE_KIND_LABELS[value] || value || '-';
}

function formatChargeType(value) {
  return CHARGE_TYPE_LABELS[value] || '';
}

function StatusBadge({ status }) {
  const map = {
    draft: { background: '#f3f4f6', color: '#4b5563', label: 'Brouillon' },
    published: { background: '#dbeafe', color: '#1d4ed8', label: 'Publiée' },
    partially_paid: { background: '#fef3c7', color: '#b45309', label: 'Partielle' },
    paid: { background: '#dcfce7', color: '#166534', label: 'Payée' },
    overdue: { background: '#fee2e2', color: '#b91c1c', label: 'En retard' },
    cancelled: { background: '#e5e7eb', color: '#374151', label: 'Annulée' },
  };
  const tone = map[status] || map.draft;

  return <span style={{ ...s.badge, background: tone.background, color: tone.color }}>{tone.label}</span>;
}

function formatMoney(value) {
  return `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))} DH`;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('fr-FR') : '-';
}

const s = {
  page: { maxWidth: 1280, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 24, flexWrap: 'wrap' },
  title: { margin: 0, fontSize: 24, fontWeight: 700, color: '#0f172a' },
  sub: { margin: '6px 0 0', color: '#64748b', fontSize: 14 },
  card: { background: '#fff', borderRadius: 16, border: '1px solid #e5e7eb', boxShadow: '0 12px 30px rgba(15,23,42,0.06)', overflow: 'hidden' },
  filters: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  table: { width: '100%', borderCollapse: 'collapse' },
  thead: { background: '#f8fafc' },
  th: { padding: '12px 16px', textAlign: 'left', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', borderBottom: '1px solid #e5e7eb' },
  td: { padding: '14px 16px', borderBottom: '1px solid #f1f5f9', verticalAlign: 'top', fontSize: 14, color: '#0f172a' },
  chargeName: { fontWeight: 600, marginBottom: 4 },
  muted: { fontSize: 12, color: '#64748b' },
  badge: { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600 },
  actions: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  primaryButton: { background: 'linear-gradient(135deg,#1e3a5f,#2d6a9f)', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 16px', fontWeight: 600, cursor: 'pointer' },
  secondaryButton: { background: '#fff', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 10, padding: '9px 14px', fontWeight: 600, cursor: 'pointer' },
  dangerButton: { background: '#fff1f2', color: '#be123c', border: '1px solid #fecdd3', borderRadius: 10, padding: '9px 14px', fontWeight: 600, cursor: 'pointer' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 10, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box' },
  select: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 10, fontSize: 14, fontFamily: 'inherit', background: '#fff', boxSizing: 'border-box' },
  textarea: { width: '100%', minHeight: 96, padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 10, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' },
  errorBanner: { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '12px 14px', borderRadius: 12, marginBottom: 16 },
  successBanner: { background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '12px 14px', borderRadius: 12, marginBottom: 16 },
  emptyCell: { padding: 40, textAlign: 'center', color: '#94a3b8' },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 40 },
  modal: { width: 'min(760px, 100%)', background: '#fff', borderRadius: 18, boxShadow: '0 30px 60px rgba(15,23,42,0.18)', overflow: 'hidden' },
  modalHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', padding: 20, borderBottom: '1px solid #e5e7eb' },
  modalTitle: { margin: 0, fontSize: 20, fontWeight: 700, color: '#0f172a' },
  modalSub: { margin: '6px 0 0', color: '#64748b', fontSize: 14 },
  closeButton: { border: 'none', background: 'transparent', fontSize: 26, lineHeight: 1, cursor: 'pointer', color: '#64748b' },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, padding: 20 },
  field: { display: 'grid', gap: 8 },
  label: { fontSize: 13, fontWeight: 600, color: '#334155' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: 10, padding: 20, borderTop: '1px solid #e5e7eb' },
};
