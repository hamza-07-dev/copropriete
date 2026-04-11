import { useEffect, useState } from 'react';

const INITIAL_FORM = {
  libelle: '',
  montant: '',
  date_charge: new Date().toISOString().slice(0, 10),
  description: '',
  type_charge: '',
  periode: '',
  id_immeuble: '',
};

export default function ChargeModal({ open, charge, immeubles, loading, errors, onClose, onSubmit, onDelete }) {
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!open) return;
    setForm({
      libelle: charge?.libelle || '',
      montant: charge?.montant || '',
      date_charge: charge?.date_charge || new Date().toISOString().slice(0, 10),
      description: charge?.description || '',
      type_charge: charge?.type_charge || '',
      periode: charge?.periode || '',
      id_immeuble: charge?.id_immeuble ? String(charge.id_immeuble) : '',
    });
  }, [open, charge]);

  if (!open) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(form);
  };

  return (
    <div className="payments-modal-overlay" role="presentation" onClick={onClose}>
      <div className="payments-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="payments-modal__header">
          <div>
            <h2>{charge ? 'Modifier la charge' : 'Nouvelle charge'}</h2>
            <p>Mettre à jour les informations financières sans changer la mise en page.</p>
          </div>
          <button type="button" className="payments-modal__close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="payments-modal__body">
          {errors.general ? <div className="payments-modal__alert">{errors.general}</div> : null}

          <label className="payments-field">
            <span>Libellé</span>
            <input name="libelle" value={form.libelle} onChange={handleChange} />
            {errors.libelle ? <small>{errors.libelle}</small> : null}
          </label>

          <div className="payments-grid-two">
            <label className="payments-field">
              <span>Montant</span>
              <input name="montant" type="number" min="0" step="0.01" value={form.montant} onChange={handleChange} />
              {errors.montant ? <small>{errors.montant}</small> : null}
            </label>

            <label className="payments-field">
              <span>Date</span>
              <input name="date_charge" type="date" value={form.date_charge} onChange={handleChange} />
              {errors.date_charge ? <small>{errors.date_charge}</small> : null}
            </label>
          </div>

          <div className="payments-grid-two">
            <label className="payments-field">
              <span>Type</span>
              <input name="type_charge" value={form.type_charge} onChange={handleChange} />
            </label>
            <label className="payments-field">
              <span>Période</span>
              <input name="periode" value={form.periode} onChange={handleChange} />
            </label>
          </div>

          <label className="payments-field">
            <span>Immeuble</span>
            <select name="id_immeuble" value={form.id_immeuble} onChange={handleChange}>
              <option value="">Choisir un immeuble</option>
              {immeubles.map((immeuble) => (
                <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>
              ))}
            </select>
            {errors.id_immeuble ? <small>{errors.id_immeuble}</small> : null}
          </label>

          <label className="payments-field">
            <span>Description</span>
            <textarea name="description" rows="3" value={form.description} onChange={handleChange} />
          </label>

          <div className="payments-modal__footer">
            {charge && onDelete ? <button className="payments-btn payments-btn--danger" type="button" onClick={onDelete} disabled={loading}>Supprimer</button> : <span />}
            <div className="payments-modal__footer-actions">
              <button className="payments-btn payments-btn--secondary" type="button" onClick={onClose}>Annuler</button>
              <button className="payments-btn payments-btn--primary" type="submit" disabled={loading}>
                {loading ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
