import { useEffect, useState } from 'react';

const INITIAL_FORM = {
  titre: '',
  type: 'Règlement',
  id_immeuble: '',
  description: '',
  fichier: null,
};

const DEFAULT_TYPES = [
  ['Règlement', 'Règlement'],
  ['PV', 'PV'],
  ['AG', 'AG'],
  ['Facture', 'Facture'],
  ['Contrat', 'Contrat'],
  ['Assurance', 'Assurance'],
];

const FINANCE_TYPES = [
  ['Facture', 'Facture'],
  ['paiement_recu', 'Reçu de paiement'],
];

export default function UploadModal({ open, immeubles, isComptable = false, loading, errors, onClose, onSubmit }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const typeOptions = isComptable ? FINANCE_TYPES : DEFAULT_TYPES;

  useEffect(() => {
    if (!open) return;
    setForm({
      ...INITIAL_FORM,
      type: isComptable ? 'Facture' : INITIAL_FORM.type,
      id_immeuble: immeubles[0]?.id_immeuble ? String(immeubles[0].id_immeuble) : '',
    });
  }, [open, immeubles, isComptable]);

  if (!open) return null;

  const handleChange = (event) => {
    const { name, value, files } = event.target;
    if (name === 'fichier') {
      setForm((prev) => ({ ...prev, fichier: files?.[0] || null }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(form);
  };

  return (
    <div className="documents-modal-overlay" role="presentation" onClick={onClose}>
      <div className="documents-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="documents-modal__header">
          <div>
            <h2>Ajouter un document</h2>
            <p>Importer un fichier en respectant la structure visuelle existante.</p>
          </div>
          <button className="documents-modal__close" type="button" onClick={onClose}>×</button>
        </div>

        <form className="documents-modal__body" onSubmit={handleSubmit}>
          {errors.general ? <div className="documents-modal__alert">{errors.general}</div> : null}

          <label className="documents-field">
            <span>Nom</span>
            <input name="titre" value={form.titre} onChange={handleChange} />
            {errors.titre ? <small>{errors.titre}</small> : null}
          </label>

          <div className="documents-grid-two">
            <label className="documents-field">
              <span>Type</span>
              <select name="type" value={form.type} onChange={handleChange}>
                {typeOptions.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              {errors.type ? <small>{errors.type}</small> : null}
            </label>

            <label className="documents-field">
              <span>Immeuble</span>
              <select name="id_immeuble" value={form.id_immeuble} onChange={handleChange}>
                <option value="">Choisir un immeuble</option>
                {immeubles.map((immeuble) => (
                  <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>{immeuble.nom}</option>
                ))}
              </select>
              {errors.id_immeuble ? <small>{errors.id_immeuble}</small> : null}
            </label>
          </div>

          <label className="documents-field">
            <span>Description</span>
            <textarea name="description" rows="3" value={form.description} onChange={handleChange} />
          </label>

          <label className="documents-field">
            <span>Fichier</span>
            <input name="fichier" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={handleChange} />
            {errors.fichier ? <small>{errors.fichier}</small> : null}
          </label>

          <div className="documents-modal__footer">
            <button className="documents-btn documents-btn--secondary" type="button" onClick={onClose}>Annuler</button>
            <button className="documents-btn documents-btn--primary" type="submit" disabled={loading}>
              {loading ? 'Import en cours...' : 'Importer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
