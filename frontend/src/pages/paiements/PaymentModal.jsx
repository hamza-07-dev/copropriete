import { useEffect, useState } from 'react';

const INITIAL_FORM = {
  montant: '',
  date_paiement: new Date().toISOString().slice(0, 10),
  mode_paiement: 'virement',
  statut: 'en_attente',
};

export default function PaymentModal({ open, mode, row, loading, errors, canDelete, onClose, onSubmit, onDelete }) {
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!open || !row) return;
    setForm({
      montant: row.payment?.montant ?? row.charge?.montant ?? '',
      date_paiement: row.payment?.date_paiement || new Date().toISOString().slice(0, 10),
      mode_paiement: row.payment?.mode_paiement || 'virement',
      statut: row.payment?.statut || 'en_attente',
    });
  }, [open, row]);

  if (!open || !row) return null;

  const readOnly = mode === 'view';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (readOnly) {
      onClose();
      return;
    }
    onSubmit(form);
  };

  return (
    <div className="payments-modal-overlay" role="presentation" onClick={onClose}>
      <div className="payments-modal payments-modal--compact" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="payments-modal__header">
          <div>
            <h2>{resolveTitle(mode)}</h2>
            <p>{row.reference} — {row.immeubleName}</p>
          </div>
          <button type="button" className="payments-modal__close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="payments-modal__body">
          {errors.general ? <div className="payments-modal__alert">{errors.general}</div> : null}

          <div className="payments-summary">
            <div><span>Résident</span><strong>{row.residentName}</strong></div>
            <div><span>Charge</span><strong>{row.charge?.libelle || row.type}</strong></div>
          </div>

          <div className="payments-grid-two">
            <label className="payments-field">
              <span>Montant</span>
              <input name="montant" type="number" min="0" step="0.01" value={form.montant} onChange={handleChange} disabled={readOnly || loading} />
              {errors.montant ? <small>{errors.montant}</small> : null}
            </label>

            <label className="payments-field">
              <span>Date</span>
              <input name="date_paiement" type="date" value={form.date_paiement} onChange={handleChange} disabled={readOnly || loading} />
              {errors.date_paiement ? <small>{errors.date_paiement}</small> : null}
            </label>
          </div>

          <div className="payments-grid-two">
            <label className="payments-field">
              <span>Mode</span>
              <select name="mode_paiement" value={form.mode_paiement} onChange={handleChange} disabled={readOnly || loading}>
                <option value="virement">Virement</option>
                <option value="cash">Espèces</option>
                <option value="cheque">Chèque</option>
                <option value="prelevement_auto">Prélèvement automatique</option>
              </select>
              {errors.mode_paiement ? <small>{errors.mode_paiement}</small> : null}
            </label>

            <label className="payments-field">
              <span>Statut</span>
              <select name="statut" value={form.statut} onChange={handleChange} disabled={(mode !== 'validate' && mode !== 'edit') || loading}>
                <option value="payé">Payé</option>
                <option value="en_attente">En attente</option>
                <option value="impayé">En retard</option>
              </select>
            </label>
          </div>

          <div className="payments-modal__footer">
            {canDelete ? <button className="payments-btn payments-btn--danger" type="button" onClick={onDelete} disabled={loading}>Supprimer</button> : <span />}
            <div className="payments-modal__footer-actions">
              <button className="payments-btn payments-btn--secondary" type="button" onClick={onClose}>Fermer</button>
              {!readOnly ? (
                <button className="payments-btn payments-btn--primary" type="submit" disabled={loading}>
                  {loading ? 'Enregistrement...' : mode === 'create' ? 'Payer' : 'Mettre à jour'}
                </button>
              ) : null}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function resolveTitle(mode) {
  if (mode === 'create') return 'Payer la charge';
  if (mode === 'validate') return 'Valider le paiement';
  if (mode === 'edit') return 'Modifier le paiement';
  return 'Détail du paiement';
}
