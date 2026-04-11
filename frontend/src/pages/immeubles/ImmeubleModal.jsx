import { useEffect, useState } from 'react';

const INITIAL_FORM = {
  nom: '',
  adresse: '',
  nombre_etages: '',
  equipements_communs: '',
  id_syndic: '',
};

export default function ImmeubleModal({
  mode,
  open,
  immeuble,
  syndics,
  canAssignSyndic,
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
      nom: immeuble?.nom || '',
      adresse: immeuble?.adresse || '',
      nombre_etages: immeuble?.nombre_etages ?? '',
      equipements_communs: immeuble?.equipements_communs || '',
      id_syndic: immeuble?.id_syndic ?? '',
    });
  }, [immeuble, open]);

  if (!open) return null;

  const isView = mode === 'view';
  const isDelete = mode === 'delete';
  const title = isDelete
    ? 'Supprimer cet immeuble'
    : mode === 'edit'
      ? 'Modifier un immeuble'
      : mode === 'view'
        ? 'Détails de l’immeuble'
        : 'Ajouter un immeuble';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const submit = (event) => {
    event.preventDefault();
    if (isView) {
      onClose();
      return;
    }
    onSubmit(form);
  };

  return (
    <div className="imm-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="imm-modal" role="dialog" aria-modal="true" aria-labelledby="imm-modal-title" onClick={(event) => event.stopPropagation()}>
        <div className="imm-modal__header">
          <h2 id="imm-modal-title">{title}</h2>
          <button className="imm-modal__close" type="button" onClick={onClose} aria-label="Fermer">
            ×
          </button>
        </div>

        {isDelete ? (
          <div className="imm-modal__body">
            <p className="imm-modal__delete-copy">
              Voulez-vous vraiment supprimer <strong>{immeuble?.nom}</strong> ? Cette action est irréversible.
            </p>
            {errors.general ? <div className="imm-modal__alert">{errors.general}</div> : null}

            <div className="imm-modal__footer">
              <button className="imm-modal__secondary" type="button" onClick={onClose}>
                Annuler
              </button>
              <button className="imm-modal__danger" type="button" onClick={onConfirmDelete} disabled={loading}>
                {loading ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="imm-modal__body">
              {errors.general ? <div className="imm-modal__alert">{errors.general}</div> : null}
              <Field
                label="Nom"
                name="nom"
                value={form.nom}
                onChange={handleChange}
                error={errors.nom}
                disabled={isView || loading}
              />
              <Field
                label="Adresse"
                name="adresse"
                value={form.adresse}
                onChange={handleChange}
                error={errors.adresse}
                disabled={isView || loading}
              />
              <Field
                label="Nombre d'étages"
                name="nombre_etages"
                type="number"
                value={form.nombre_etages}
                onChange={handleChange}
                error={errors.nombre_etages}
                disabled={isView || loading}
              />
              <Field
                label="Équipements communs"
                name="equipements_communs"
                value={form.equipements_communs}
                onChange={handleChange}
                error={errors.equipements_communs}
                disabled={isView || loading}
                textarea
              />

              {canAssignSyndic ? (
                <div className="imm-field">
                  <label htmlFor="id_syndic">Syndic</label>
                  <select
                    id="id_syndic"
                    name="id_syndic"
                    value={form.id_syndic}
                    onChange={handleChange}
                    disabled={isView || loading}
                  >
                    <option value="">Aucun syndic</option>
                    {syndics.map((syndic) => (
                      <option key={syndic.id} value={syndic.id}>
                        {syndic.name}
                      </option>
                    ))}
                  </select>
                  {errors.id_syndic ? <span className="imm-field__error">{errors.id_syndic}</span> : null}
                </div>
              ) : null}
            </div>

            <div className="imm-modal__footer">
              <button className="imm-modal__secondary" type="button" onClick={onClose}>
                {isView ? 'Fermer' : 'Annuler'}
              </button>
              {!isView ? (
                <button className="imm-modal__primary" type="submit" disabled={loading}>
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

function Field({
  label,
  name,
  value,
  onChange,
  error,
  disabled,
  type = 'text',
  textarea = false,
}) {
  return (
    <div className="imm-field">
      <label htmlFor={name}>{label}</label>
      {textarea ? (
        <textarea id={name} name={name} value={value} onChange={onChange} disabled={disabled} rows={3} />
      ) : (
        <input id={name} name={name} type={type} value={value} onChange={onChange} disabled={disabled} />
      )}
      {error ? <span className="imm-field__error">{error}</span> : null}
    </div>
  );
}
