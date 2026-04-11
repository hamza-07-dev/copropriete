import { useEffect, useState } from 'react';

const INITIAL_FORM = {
  numero_lot: '',
  type: 'Appartement',
  surface: '',
  id_immeuble: '',
};

export default function LotModal({
  open,
  mode,
  lot,
  immeubles,
  loading,
  errors,
  onClose,
  onSubmit,
  onConfirmDelete,
}) {
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!open) return;
    setForm({
      numero_lot: lot?.numero_lot || '',
      type: lot?.type || 'Appartement',
      surface: lot?.surface ?? '',
      id_immeuble: lot?.id_immeuble ? String(lot.id_immeuble) : '',
    });
  }, [lot, open]);

  if (!open) return null;

  const isDelete = mode === 'delete';
  const isView = mode === 'view';
  const title = isDelete
    ? 'Supprimer ce lot'
    : mode === 'edit'
      ? 'Modifier un lot'
      : mode === 'view'
        ? 'Détails du lot'
        : 'Ajouter un lot';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isView) return onClose();
    onSubmit(form);
  };

  return (
    <div className="lot-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="lot-modal" role="dialog" aria-modal="true" aria-labelledby="lot-modal-title" onClick={(event) => event.stopPropagation()}>
        <div className="lot-modal__header">
          <h2 id="lot-modal-title">{title}</h2>
          <button className="lot-modal__close" type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>

        {isDelete ? (
          <div className="lot-modal__body">
            <p className="lot-modal__delete-copy">
              Voulez-vous vraiment supprimer le lot <strong>{lot?.numero_lot}</strong> ?
            </p>
            {errors.general ? <div className="lot-modal__alert">{errors.general}</div> : null}
            <div className="lot-modal__footer">
              <button className="lot-modal__secondary" type="button" onClick={onClose}>Annuler</button>
              <button className="lot-modal__danger" type="button" onClick={onConfirmDelete} disabled={loading}>
                {loading ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="lot-modal__body">
              {errors.general ? <div className="lot-modal__alert">{errors.general}</div> : null}
              <Field label="Numéro de lot" name="numero_lot" value={form.numero_lot} onChange={handleChange} error={errors.numero_lot} disabled={isView || loading} />
              <div className="lot-field">
                <label htmlFor="type">Type</label>
                <select id="type" name="type" value={form.type} onChange={handleChange} disabled={isView || loading}>
                  <option value="Appartement">Appartement</option>
                  <option value="Commerce">Commerce</option>
                  <option value="Parking">Parking</option>
                  <option value="Cave">Cave</option>
                  <option value="Autre">Autre</option>
                </select>
                {errors.type ? <span className="lot-field__error">{errors.type}</span> : null}
              </div>
              <Field label="Surface" name="surface" type="number" value={form.surface} onChange={handleChange} error={errors.surface} disabled={isView || loading} />
              <div className="lot-field">
                <label htmlFor="id_immeuble">Immeuble</label>
                <select id="id_immeuble" name="id_immeuble" value={form.id_immeuble} onChange={handleChange} disabled={isView || loading}>
                  <option value="">Sélectionner</option>
                  {immeubles.map((immeuble) => (
                    <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>
                  ))}
                </select>
                {errors.id_immeuble ? <span className="lot-field__error">{errors.id_immeuble}</span> : null}
              </div>
            </div>
            <div className="lot-modal__footer">
              <button className="lot-modal__secondary" type="button" onClick={onClose}>
                {isView ? 'Fermer' : 'Annuler'}
              </button>
              {!isView ? (
                <button className="lot-modal__primary" type="submit" disabled={loading}>
                  {loading ? 'Enregistrement...' : mode === 'edit' ? 'Enregistrer' : 'Ajouter'}
                </button>
              ) : null}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function Field({ label, name, value, onChange, error, disabled, type = 'text' }) {
  return (
    <div className="lot-field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} value={value} onChange={onChange} disabled={disabled} />
      {error ? <span className="lot-field__error">{error}</span> : null}
    </div>
  );
}
