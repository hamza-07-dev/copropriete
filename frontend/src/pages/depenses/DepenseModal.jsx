import { useEffect, useMemo, useState } from 'react';

const EMPTY_FORM = {
  libelle: '',
  description: '',
  montant: '',
  categorie: '',
  date_expense: new Date().toISOString().slice(0, 10),
  id_immeuble: '',
  budget_id: '',
  incident_id: '',
  prestataire_id: '',
};

const DEFAULT_INITIAL_VALUES = {};

export default function DepenseModal({
  open,
  depense = null,
  initialValues = DEFAULT_INITIAL_VALUES,
  immeubles = [],
  budgets = [],
  prestataires = [],
  loading = false,
  error = '',
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!open) return;

    setForm({
      ...EMPTY_FORM,
      ...initialValues,
      ...(depense || {}),
      description: depense?.description ?? initialValues.description ?? '',
      montant: depense?.montant != null ? String(depense.montant) : (initialValues.montant || ''),
      id_immeuble: String(depense?.id_immeuble || initialValues.id_immeuble || ''),
      budget_id: depense?.budget_id || initialValues.budget_id || '',
      incident_id: depense?.incident_id || initialValues.incident_id || '',
      prestataire_id: depense?.prestataire_id || initialValues.prestataire_id || '',
      date_expense: depense?.date_expense || initialValues.date_expense || EMPTY_FORM.date_expense,
    });
  }, [depense, initialValues, open]);

  const title = depense ? 'Modifier la depense' : 'Declarer une depense';
  const incidentLocked = Boolean(initialValues.incident_id);
  const immeubleLocked = Boolean(initialValues.id_immeuble);
  const prestataireLocked = Boolean(initialValues.prestataire_id);

  const selectedImmeubleName = useMemo(() => {
    const selected = immeubles.find((immeuble) => String(immeuble.id_immeuble) === String(form.id_immeuble));
    return selected?.nom || initialValues.immeuble_nom || 'Immeuble lie';
  }, [form.id_immeuble, immeubles, initialValues.immeuble_nom]);

  const filteredBudgets = useMemo(() => {
    if (!form.id_immeuble) return budgets;
    return budgets.filter((budget) => String(budget.immeuble_id) === String(form.id_immeuble));
  }, [budgets, form.id_immeuble]);

  if (!open) return null;

  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const submit = (event) => {
    event.preventDefault();
    const description = (form.description || '').trim();
    const payload = {
      titre: form.libelle.trim(),
      libelle: form.libelle.trim(),
      description,
      montant: Number(form.montant),
      categorie: form.categorie.trim() || null,
      date_depense: form.date_expense,
      date_expense: form.date_expense,
      immeuble_id: Number(form.id_immeuble),
      id_immeuble: Number(form.id_immeuble),
      budget_id: form.budget_id ? Number(form.budget_id) : null,
      incident_id: form.incident_id ? Number(form.incident_id) : null,
      prestataire_id: form.prestataire_id ? Number(form.prestataire_id) : null,
    };

    console.log('Submitting depense...', payload);
    onSubmit(payload);
  };

  return (
    <div style={s.overlay} onClick={onClose}>
      <form style={s.modal} onSubmit={submit} onClick={(event) => event.stopPropagation()}>
        <div style={s.header}>
          <div>
            <h2 style={s.title}>{title}</h2>
            <p style={s.sub}>La depense sera visible par le comptable.</p>
          </div>
          <button style={s.closeButton} type="button" onClick={onClose}>x</button>
        </div>

        {error ? <div style={s.error}>{error}</div> : null}

        <div style={s.grid}>
          <Field label="Titre" full>
            <input style={s.input} value={form.libelle} onChange={(event) => update('libelle', event.target.value)} required maxLength={255} />
          </Field>

          <Field label="Montant">
            <input style={s.input} type="number" min="0" step="0.01" value={form.montant} onChange={(event) => update('montant', event.target.value)} required />
          </Field>

          <Field label="Categorie">
            <input style={s.input} value={form.categorie} onChange={(event) => update('categorie', event.target.value)} placeholder="maintenance, reparation..." required />
          </Field>

          <Field label="Date">
            <input style={s.input} type="date" value={form.date_expense} onChange={(event) => update('date_expense', event.target.value)} required />
          </Field>

          <Field label="Immeuble">
            {immeubleLocked ? (
              <div style={s.readonly}>{selectedImmeubleName}</div>
            ) : (
              <select style={s.input} value={form.id_immeuble} onChange={(event) => update('id_immeuble', event.target.value)} required>
                <option value="">Selectionner un immeuble</option>
                {immeubles.map((immeuble) => (
                  <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>
                ))}
              </select>
            )}
          </Field>

          <Field label="Budget annuel">
            <select style={s.input} value={form.budget_id} onChange={(event) => update('budget_id', event.target.value)}>
              <option value="">Aucun budget</option>
              {filteredBudgets.map((budget) => (
                <option key={budget.id} value={budget.id}>
                  {budget.year || 'Sans année'} - {budget.type || 'budget'} - {Number(budget.montant_total || 0).toLocaleString('fr-FR')} DH
                </option>
              ))}
            </select>
          </Field>

          <Field label="Prestataire" full>
            {prestataireLocked ? (
              <div style={s.readonly}>{initialValues.prestataire_nom || 'Prestataire lie'}</div>
            ) : (
              <select style={s.input} value={form.prestataire_id} onChange={(event) => update('prestataire_id', event.target.value)}>
                <option value="">Aucun prestataire</option>
                {prestataires.map((prestataire) => (
                  <option key={prestataire.id} value={prestataire.id}>{prestataire.name} - {prestataire.email}</option>
                ))}
              </select>
            )}
          </Field>

          {incidentLocked ? (
            <Field label="Incident lie" full>
              <div style={s.readonly}>Incident #{form.incident_id}</div>
            </Field>
          ) : null}

          <Field label="Description" full>
            <textarea style={s.textarea} rows={4} value={form.description || ''} onChange={(event) => update('description', event.target.value)} />
          </Field>
        </div>

        <div style={s.actions}>
          <button style={s.secondaryButton} type="button" onClick={onClose}>Annuler</button>
          <button style={s.primaryButton} type="submit" disabled={loading}>
            {loading ? 'Enregistrement...' : depense ? 'Enregistrer' : 'Creer la depense'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children, full = false }) {
  return (
    <label style={{ ...s.field, gridColumn: full ? '1 / -1' : 'auto' }}>
      <span style={s.label}>{label}</span>
      {children}
    </label>
  );
}

const s = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 50 },
  modal: { width: 'min(680px, 100%)', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 10, boxShadow: '0 30px 60px rgba(15,23,42,0.18)' },
  header: { display: 'flex', justifyContent: 'space-between', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  title: { margin: 0, fontSize: 18, fontWeight: 700, color: '#111827' },
  sub: { margin: '4px 0 0', fontSize: 13, color: '#6b7280' },
  closeButton: { border: 'none', background: 'transparent', fontSize: 22, color: '#6b7280', cursor: 'pointer' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 14, padding: 20 },
  field: { display: 'grid', gap: 7 },
  label: { fontSize: 13, fontWeight: 600, color: '#374151' },
  input: { width: '100%', boxSizing: 'border-box', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 12px', fontSize: 14, fontFamily: 'inherit', background: '#fff' },
  textarea: { width: '100%', boxSizing: 'border-box', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 12px', fontSize: 14, fontFamily: 'inherit', resize: 'vertical' },
  readonly: { border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 12px', fontSize: 14, color: '#374151', background: '#f9fafb' },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: 10, padding: 20, borderTop: '1px solid #e5e7eb' },
  primaryButton: { background: '#1f6f8b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 16px', fontWeight: 600, cursor: 'pointer' },
  secondaryButton: { background: '#fff', color: '#374151', border: '1px solid #d1d5db', borderRadius: 8, padding: '10px 16px', fontWeight: 600, cursor: 'pointer' },
  error: { margin: '14px 20px 0', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 12px', fontSize: 13 },
};
