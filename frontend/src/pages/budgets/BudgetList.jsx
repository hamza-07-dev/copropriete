import { useCallback, useEffect, useMemo, useState } from 'react';
import { createBudget, activateBudget, getBudgets } from '../../services/budgetService';
import { getImmeubles } from '../../services/immeubleService';
import { useAuth } from '../../context/AuthContext';

const INITIAL_FORM = {
  immeuble_id: '',
  year: new Date().getFullYear(),
  type: 'annuel',
  montant_total: '',
  date_debut: new Date().toISOString().slice(0, 10),
  date_fin: '',
  number_of_calls: 12,
  frequency: 'monthly',
  description: '',
  items: [
    { libelle: '', montant_prevu: '', categorie: '', description: '' },
  ],
};

const TYPE_LABELS = {
  annuel: 'Budget annuel',
  courant: 'Budget courant',
  travaux: 'Budget travaux',
  exceptionnel: 'Budget exceptionnel',
};

export default function BudgetList() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'comptable';
  const [budgets, setBudgets] = useState([]);
  const [immeubles, setImmeubles] = useState([]);
  const [filters, setFilters] = useState({ statut: '', type: '', immeuble_id: '', year: '' });
  const [form, setForm] = useState(INITIAL_FORM);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activatingId, setActivatingId] = useState(null);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [budgetRes, immeubleRes] = await Promise.all([
        getBudgets({ ...filters, per_page: 100 }),
        getImmeubles(1, 100),
      ]);

      setBudgets(budgetRes.data.data?.data || []);
      setImmeubles(immeubleRes.data.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger les budgets.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  // Live totals for the creation form
  const formItemsTotal = useMemo(() => {
    return form.items
      .filter((item) => item.libelle?.trim() || item.montant_prevu)
      .reduce((sum, item) => sum + (parseFloat(item.montant_prevu) || 0), 0);
  }, [form.items]);

  const formRestant = useMemo(() => {
    const total = parseFloat(form.montant_total) || 0;
    return total - formItemsTotal;
  }, [form.montant_total, formItemsTotal]);

  const formBalanced = useMemo(() => {
    const total = parseFloat(form.montant_total) || 0;
    return total > 0 && Math.abs(formRestant) < 0.01;
  }, [form.montant_total, formRestant]);

  const totals = useMemo(() => budgets.reduce((acc, budget) => {
    acc.total += Number(budget.montant_total || 0);
    acc.generated += Number(budget.charges_total || 0);
    acc.expenses += Number(budget.depenses_total || 0);
    acc.calls += Number(budget.charges_count || 0);
    return acc;
  }, { total: 0, generated: 0, expenses: 0, calls: 0 }), [budgets]);

  const openCreate = () => {
    setForm(INITIAL_FORM);
    setError('');
    setFormError('');
    setModalOpen(true);
  };

  const submit = async () => {
    setFormError('');

    // --- Frontend validation ---
    const totalBudget = parseFloat(form.montant_total) || 0;
    if (!form.immeuble_id) { setFormError("Veuillez sélectionner un immeuble."); return; }
    if (totalBudget <= 0) { setFormError("Le montant total du budget doit être supérieur à 0."); return; }

    const validItems = form.items.filter((item) => item.libelle?.trim() || item.montant_prevu);
    if (validItems.length === 0) { setFormError("Ajoutez au moins un poste budgétaire."); return; }

    const hasBlankLibelle = validItems.some((item) => !item.libelle?.trim());
    if (hasBlankLibelle) { setFormError("Chaque poste budgétaire doit avoir un libellé."); return; }

    const hasZeroAmount = validItems.some((item) => (parseFloat(item.montant_prevu) || 0) <= 0);
    if (hasZeroAmount) { setFormError("Chaque poste budgétaire doit avoir un montant prévu supérieur à 0."); return; }

    if (Math.abs(formRestant) >= 0.01) {
      const sign = formRestant > 0 ? `Il reste ${formatMoney(formRestant)} à répartir.` : `Le total dépasse le budget de ${formatMoney(Math.abs(formRestant))}.`;
      setFormError(`Le total des postes budgétaires (${formatMoney(formItemsTotal)}) doit être égal au montant total du budget (${formatMoney(totalBudget)}). ${sign}`);
      return;
    }
    // --- End validation ---

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await createBudget({
        immeuble_id: Number(form.immeuble_id),
        annee: Number(form.year),
        year: Number(form.year),
        type: form.type,
        montant_total: Number(form.montant_total),
        date_debut: form.date_debut,
        date_fin: form.date_fin,
        number_of_calls: Number(form.number_of_calls),
        frequency: form.frequency,
        description: form.description?.trim() || null,
        items: form.items
          .filter((item) => item.libelle?.trim() || item.montant_prevu)
          .map((item) => ({
            libelle: item.libelle.trim(),
            montant_prevu: Number(item.montant_prevu || 0),
            montant_consomme: Number(item.montant_consomme || 0),
            categorie: item.categorie?.trim() || null,
            description: item.description?.trim() || null,
          })),
        statut: 'draft',
      });

      setSuccess('Budget créé. Vous pouvez maintenant l’activer pour générer les appels de fonds.');
      setModalOpen(false);
      setForm(INITIAL_FORM);
      await load();
    } catch (err) {
      setError(fieldErrorMessage(err) || err.response?.data?.message || 'Impossible de créer ce budget.');
    } finally {
      setSaving(false);
    }
  };

  const activate = async (budget) => {
    if (!window.confirm(`Activer ${TYPE_LABELS[budget.type] || budget.type} et générer les appels de fonds ?`)) return;

    setActivatingId(budget.id);
    setError('');
    setSuccess('');

    try {
      await activateBudget(budget.id, {
        number_of_calls: budget.number_of_calls || 1,
        frequency: budget.frequency || 'monthly',
        start_date: budget.date_debut,
      });

      setSuccess('Budget activé et appels de fonds générés.');
      await load();
    } catch (err) {
      setError(fieldErrorMessage(err) || err.response?.data?.message || 'Impossible d’activer ce budget.');
    } finally {
      setActivatingId(null);
    }
  };

  const updateItem = (index, field, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (
        itemIndex === index ? { ...item, [field]: value } : item
      )),
    }));
  };

  const addItem = () => {
    setForm((current) => ({
      ...current,
      items: [...current.items, { libelle: '', montant_prevu: '', categorie: '', description: '' }],
    }));
  };

  const removeItem = (index) => {
    setForm((current) => ({
      ...current,
      items: current.items.length > 1
        ? current.items.filter((_, itemIndex) => itemIndex !== index)
        : current.items,
    }));
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Budgets</h1>
          <p style={s.sub}>Préparez les budgets courants ou travaux, puis générez les appels de fonds par lot.</p>
        </div>
        {canManage ? (
          <button style={s.primaryButton} type="button" onClick={openCreate}>
            Nouveau budget
          </button>
        ) : null}
      </div>

      {error ? <div style={s.errorBanner}>{error}</div> : null}
      {success ? <div style={s.successBanner}>{success}</div> : null}

      <div style={s.summaryGrid}>
        <Summary label="Budgets affichés" value={budgets.length} />
        <Summary label="Montant budgété" value={formatMoney(totals.total)} />
        <Summary label="Appels générés" value={totals.calls} />
        <Summary label="Montant appelé" value={formatMoney(totals.generated)} />
        <Summary label="Dépenses liées" value={formatMoney(totals.expenses)} />
        <Summary label="Solde budget" value={formatMoney(totals.total - totals.expenses)} />
      </div>

      <div style={s.card}>
        <div style={s.filters}>
          <select style={s.select} value={filters.statut} onChange={(event) => setFilters((current) => ({ ...current, statut: event.target.value }))}>
            <option value="">Tous statuts</option>
            <option value="draft">Brouillon</option>
            <option value="actif">Actif</option>
            <option value="cloture">Clôturé</option>
          </select>
          <select style={s.select} value={filters.type} onChange={(event) => setFilters((current) => ({ ...current, type: event.target.value }))}>
            <option value="">Tous types</option>
            <option value="annuel">Annuel</option>
            <option value="travaux">Travaux</option>
            <option value="exceptionnel">Exceptionnel</option>
          </select>
          <select style={s.select} value={filters.immeuble_id} onChange={(event) => setFilters((current) => ({ ...current, immeuble_id: event.target.value }))}>
            <option value="">Tous immeubles</option>
            {immeubles.map((immeuble) => (
              <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>
            ))}
          </select>
          <input
            style={s.input}
            type="number"
            min="2000"
            max="2100"
            placeholder="Année"
            value={filters.year}
            onChange={(event) => setFilters((current) => ({ ...current, year: event.target.value }))}
          />
        </div>

        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>Budget</th>
              <th style={s.th}>Année</th>
              <th style={s.th}>Immeuble</th>
              <th style={s.th}>Montant</th>
              <th style={s.th}>Dépenses</th>
              <th style={s.th}>Postes</th>
              <th style={s.th}>Période</th>
              <th style={s.th}>Appels</th>
              <th style={s.th}>Statut</th>
              {canManage ? <th style={s.th}>Action</th> : null}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td style={s.emptyCell} colSpan={canManage ? 10 : 9}>Chargement...</td></tr>
            ) : budgets.length ? budgets.map((budget) => (
              <tr key={budget.id}>
                <td style={s.td}>
                  <div style={s.name}>{TYPE_LABELS[budget.type] || budget.type}</div>
                  <div style={s.muted}>{frequencyLabel(budget.frequency)} / {budget.number_of_calls} appel(s)</div>
                  {budget.description ? <div style={s.muted}>{budget.description}</div> : null}
                </td>
                <td style={s.td}>{budget.year || '-'}</td>
                <td style={s.td}>{budget.immeuble?.nom || '-'}</td>
                <td style={s.td}>{formatMoney(budget.montant_total)}</td>
                <td style={s.td}>
                  <div>{formatMoney(budget.depenses_total)}</div>
                  <div style={s.muted}>Solde {formatMoney(Number(budget.montant_total || 0) - Number(budget.depenses_total || 0))}</div>
                </td>
                <td style={s.td}>
                  <div>{budget.items?.length || 0} poste(s)</div>
                  <div style={s.muted}>{formatMoney(budget.items_total)}</div>
                </td>
                <td style={s.td}>{formatDate(budget.date_debut)} - {formatDate(budget.date_fin)}</td>
                <td style={s.td}>
                  <div>{budget.charges_count || 0} appel(s)</div>
                  <div style={s.muted}>{formatMoney(budget.charges_total)}</div>
                </td>
                <td style={s.td}><StatusBadge status={budget.statut} /></td>
                {canManage ? (
                  <td style={s.td}>
                    {budget.statut === 'draft' ? (
                      <button style={s.primaryButton} type="button" onClick={() => activate(budget)} disabled={activatingId === budget.id}>
                        {activatingId === budget.id ? 'Activation...' : 'Activer'}
                      </button>
                    ) : (
                      <span style={s.muted}>-</span>
                    )}
                  </td>
                ) : null}
              </tr>
            )) : (
              <tr><td style={s.emptyCell} colSpan={canManage ? 10 : 9}>Aucun budget</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen ? (
        <div style={s.overlay} onClick={() => !saving && setModalOpen(false)}>
          <div style={s.modal} onClick={(event) => event.stopPropagation()}>
            <div style={s.modalHeader}>
              <div>
                <h3 style={s.modalTitle}>Nouveau budget</h3>
                <p style={s.modalSub}>Le budget restera en brouillon jusqu’à activation.</p>
              </div>
              <button style={s.closeButton} type="button" onClick={() => !saving && setModalOpen(false)}>×</button>
            </div>
            <div style={s.formGrid}>
              <Field label="Immeuble">
                <select style={s.select} value={form.immeuble_id} onChange={(event) => setForm((current) => ({ ...current, immeuble_id: event.target.value }))}>
                  <option value="">Sélectionner</option>
                  {immeubles.map((immeuble) => <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>)}
                </select>
              </Field>
              <Field label="Type">
                <select style={s.select} value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}>
                  <option value="annuel">Annuel</option>
                  <option value="travaux">Travaux</option>
                  <option value="exceptionnel">Exceptionnel</option>
                </select>
              </Field>
              <Field label="Année">
                <input style={s.input} type="number" min="2000" max="2100" value={form.year} onChange={(event) => setForm((current) => ({ ...current, year: event.target.value }))} />
              </Field>
              <Field label="Montant total">
                <input style={s.input} type="number" min="0" step="0.01" value={form.montant_total} onChange={(event) => setForm((current) => ({ ...current, montant_total: event.target.value }))} />
              </Field>
              <Field label="Nombre d’appels">
                <input style={s.input} type="number" min="1" max="24" value={form.number_of_calls} onChange={(event) => setForm((current) => ({ ...current, number_of_calls: event.target.value }))} />
              </Field>
              <Field label="Date début">
                <input style={s.input} type="date" value={form.date_debut} onChange={(event) => setForm((current) => ({ ...current, date_debut: event.target.value }))} />
              </Field>
              <Field label="Date fin">
                <input style={s.input} type="date" value={form.date_fin} onChange={(event) => setForm((current) => ({ ...current, date_fin: event.target.value }))} />
              </Field>
              <Field label="Fréquence" full>
                <select style={s.select} value={form.frequency} onChange={(event) => setForm((current) => ({
                  ...current,
                  frequency: event.target.value,
                  number_of_calls: callsForFrequency(event.target.value),
                }))}>
                  <option value="monthly">Mensuelle</option>
                  <option value="quarterly">Trimestrielle</option>
                  <option value="yearly">Annuelle</option>
                </select>
              </Field>
              <Field label="Description" full>
                <textarea style={s.textarea} rows={3} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
              </Field>
              <div style={s.itemsSection}>
                <div style={s.itemsHeader}>
                  <span style={s.label}>Postes budgétaires</span>
                  <button style={s.secondaryButton} type="button" onClick={addItem}>+ Ajouter un poste</button>
                </div>

                {/* Column headers */}
                <div style={{ ...s.itemRow, opacity: 0.55 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', paddingLeft: 12 }}>Libellé *</span>
                  <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', paddingLeft: 12 }}>Montant prévu *</span>
                  <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', paddingLeft: 12 }}>Catégorie</span>
                  <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b', paddingLeft: 12 }}>Description</span>
                  <span />
                </div>

                {form.items.map((item, index) => (
                  <div style={s.itemRow} key={index}>
                    <input style={s.input} placeholder="Ex : Entretien parties communes" value={item.libelle} onChange={(event) => updateItem(index, 'libelle', event.target.value)} />
                    <input style={s.input} type="number" min="0.01" step="0.01" placeholder="0.00" value={item.montant_prevu} onChange={(event) => updateItem(index, 'montant_prevu', event.target.value)} />
                    <input style={s.input} placeholder="Ex : maintenance" value={item.categorie} onChange={(event) => updateItem(index, 'categorie', event.target.value)} />
                    <input style={s.input} placeholder="Optionnel" value={item.description} onChange={(event) => updateItem(index, 'description', event.target.value)} />
                    <button style={{ ...s.secondaryButton, color: '#b91c1c', borderColor: '#fecaca' }} type="button" onClick={() => removeItem(index)} disabled={form.items.length <= 1}>×</button>
                  </div>
                ))}

                {/* Live totals bar */}
                {(() => {
                  const total = parseFloat(form.montant_total) || 0;
                  const isBalanced = total > 0 && Math.abs(formRestant) < 0.01;
                  const isOver = formRestant < -0.01;
                  const barColor = isBalanced ? '#166534' : isOver ? '#b91c1c' : '#b45309';
                  const barBg   = isBalanced ? '#f0fdf4' : isOver ? '#fef2f2' : '#fffbeb';
                  const barBorder = isBalanced ? '#bbf7d0' : isOver ? '#fecaca' : '#fde68a';
                  const pct = total > 0 ? Math.min((formItemsTotal / total) * 100, 100) : 0;

                  return (
                    <div style={{ border: `1px solid ${barBorder}`, borderRadius: 10, padding: '14px 16px', background: barBg, display: 'grid', gap: 10 }}>
                      {/* Progress bar */}
                      <div style={{ height: 8, background: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: barColor, borderRadius: 4, transition: 'width .25s' }} />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 13, color: '#374151' }}>
                            Budget total : <strong>{formatMoney(total)}</strong>
                          </span>
                          <span style={{ fontSize: 13, color: '#374151' }}>
                            Total postes : <strong>{formatMoney(formItemsTotal)}</strong>
                          </span>
                          <span style={{ fontSize: 13, fontWeight: 700, color: barColor }}>
                            {isBalanced
                              ? '✓ Totaux équilibrés'
                              : isOver
                              ? `Dépassement : ${formatMoney(Math.abs(formRestant))}`
                              : `Reste à répartir : ${formatMoney(formRestant)}`}
                          </span>
                        </div>
                        {isBalanced && (
                          <span style={{ fontSize: 11, fontWeight: 700, background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', borderRadius: 99, padding: '3px 10px' }}>
                            Prêt à créer
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
            {formError ? (
              <div style={{ margin: '0 20px', padding: '12px 14px', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: 8, fontSize: 13 }}>
                {formError}
              </div>
            ) : null}
            <div style={s.modalActions}>
              <button style={s.secondaryButton} type="button" onClick={() => { setModalOpen(false); setFormError(''); }} disabled={saving}>Annuler</button>
              <button
                style={{ ...s.primaryButton, opacity: formBalanced ? 1 : 0.55, cursor: formBalanced ? 'pointer' : 'not-allowed' }}
                type="button"
                onClick={submit}
                disabled={saving || !formBalanced}
                title={!formBalanced ? 'Le total des postes doit être égal au montant total du budget.' : ''}
              >
                {saving ? 'Création...' : 'Créer le budget'}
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

function Summary({ label, value }) {
  return (
    <div style={s.summaryCard}>
      <span style={s.summaryLabel}>{label}</span>
      <strong style={s.summaryValue}>{value}</strong>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    draft: { label: 'Brouillon', background: '#f3f4f6', color: '#4b5563' },
    active: { label: 'Actif', background: '#dcfce7', color: '#166534' },
    actif: { label: 'Actif', background: '#dcfce7', color: '#166534' },
    closed: { label: 'Clôturé', background: '#e5e7eb', color: '#374151' },
    cloture: { label: 'Clôturé', background: '#e5e7eb', color: '#374151' },
  };
  const tone = map[status] || map.draft;

  return <span style={{ ...s.badge, background: tone.background, color: tone.color }}>{tone.label}</span>;
}

function fieldErrorMessage(err) {
  const errors = err.response?.data?.errors;
  if (!errors) return '';
  return Object.values(errors).flat().join(' ');
}

function formatMoney(value) {
  return `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))} DH`;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('fr-FR') : '-';
}

function frequencyLabel(value) {
  const labels = {
    monthly: 'Mensuel',
    quarterly: 'Trimestriel',
    yearly: 'Annuel',
    mensuel: 'Mensuel',
    trimestriel: 'Trimestriel',
    annuel: 'Annuel',
  };

  return labels[value] || value || '-';
}

function callsForFrequency(value) {
  if (value === 'monthly' || value === 'mensuel') return 12;
  if (value === 'quarterly' || value === 'trimestriel') return 4;
  return 1;
}

const s = {
  page: { maxWidth: 1280, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 24, flexWrap: 'wrap' },
  title: { margin: 0, fontSize: 24, fontWeight: 700, color: '#0f172a' },
  sub: { margin: '6px 0 0', color: '#64748b', fontSize: 14 },
  summaryGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 14, marginBottom: 18 },
  summaryCard: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 16, display: 'grid', gap: 6 },
  summaryLabel: { fontSize: 12, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0 },
  summaryValue: { fontSize: 20, color: '#0f172a' },
  card: { background: '#fff', borderRadius: 8, border: '1px solid #e5e7eb', boxShadow: '0 12px 30px rgba(15,23,42,0.06)', overflow: 'hidden' },
  filters: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 12, padding: 20, borderBottom: '1px solid #e5e7eb' },
  table: { width: '100%', borderCollapse: 'collapse' },
  thead: { background: '#f8fafc' },
  th: { padding: '12px 16px', textAlign: 'left', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0, color: '#64748b', borderBottom: '1px solid #e5e7eb' },
  td: { padding: '14px 16px', borderBottom: '1px solid #f1f5f9', verticalAlign: 'top', fontSize: 14, color: '#0f172a' },
  name: { fontWeight: 700, marginBottom: 4 },
  muted: { fontSize: 12, color: '#64748b' },
  badge: { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 700 },
  primaryButton: { background: '#1f6f8b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 16px', fontWeight: 700, cursor: 'pointer' },
  secondaryButton: { background: '#fff', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 8, padding: '9px 14px', fontWeight: 700, cursor: 'pointer' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box' },
  select: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', background: '#fff', boxSizing: 'border-box' },
  textarea: { width: '100%', padding: '10px 12px', border: '1px solid #dbe3ef', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' },
  errorBanner: { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '12px 14px', borderRadius: 8, marginBottom: 16 },
  successBanner: { background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '12px 14px', borderRadius: 8, marginBottom: 16 },
  emptyCell: { padding: 40, textAlign: 'center', color: '#94a3b8' },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 40 },
  modal: { width: 'min(720px, 100%)', background: '#fff', borderRadius: 8, boxShadow: '0 30px 60px rgba(15,23,42,0.18)', overflow: 'hidden' },
  modalHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', padding: 20, borderBottom: '1px solid #e5e7eb' },
  modalTitle: { margin: 0, fontSize: 20, fontWeight: 700, color: '#0f172a' },
  modalSub: { margin: '6px 0 0', color: '#64748b', fontSize: 14 },
  closeButton: { border: 'none', background: 'transparent', fontSize: 26, lineHeight: 1, cursor: 'pointer', color: '#64748b' },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, padding: 20 },
  field: { display: 'grid', gap: 8 },
  label: { fontSize: 13, fontWeight: 700, color: '#334155' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: 10, padding: 20, borderTop: '1px solid #e5e7eb' },
  itemsSection: { gridColumn: '1 / -1', display: 'grid', gap: 12 },
  itemsHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  itemRow: { display: 'grid', gridTemplateColumns: '1.2fr 130px 130px 1fr auto', gap: 8, alignItems: 'center' },
};
