export default function ResidentModal({
  error,
  form,
  loading,
  lots,
  mode,
  open,
  residents,
  onChange,
  onClose,
  onSubmit,
}) {
  if (!open) return null;

  const availableResidents = residents.filter((resident) => resident.id);
  const selectableLots = form.immeubleId
    ? lots.filter((lot) => String(lot.id_immeuble) === String(form.immeubleId))
    : lots;

  const selectedResident = availableResidents.find((resident) => String(resident.id) === String(form.userId));

  return (
    <div className="rp-modal-overlay" onClick={onClose}>
      <div className="rp-modal" onClick={(event) => event.stopPropagation()}>
        <div className="rp-modal-header">
          <div>
            <h3>{mode === 'edit' ? 'Modifier une affectation' : 'Affecter un resident'}</h3>
            <p>Associez un compte existant a un lot et a son immeuble.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer">x</button>
        </div>

        {error ? <div className="rp-error-banner rp-modal-error">{error}</div> : null}

        <div className="rp-form-grid">
          <div className="rp-form-group rp-form-group-full">
            <label htmlFor="resident-user">Compte resident</label>
            <select
              id="resident-user"
              value={form.userId}
              onChange={(event) => onChange('userId', event.target.value)}
              disabled={mode === 'edit'}
            >
              <option value="">Selectionnez un compte</option>
              {availableResidents.map((resident) => (
                <option key={resident.id} value={resident.id}>
                  {resident.nomComplet} - {resident.typeLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="rp-form-group">
            <label htmlFor="resident-type">Type</label>
            <input
              id="resident-type"
              type="text"
              value={selectedResident?.typeLabel || form.typeLabel || '-'}
              readOnly
            />
          </div>

          <div className="rp-form-group">
            <label htmlFor="resident-email">Email</label>
            <input
              id="resident-email"
              type="text"
              value={selectedResident?.email || form.email || '-'}
              readOnly
            />
          </div>

          <div className="rp-form-group">
            <label htmlFor="resident-immeuble">Immeuble</label>
            <select
              id="resident-immeuble"
              value={form.immeubleId}
              onChange={(event) => onChange('immeubleId', event.target.value)}
            >
              <option value="">Selectionnez un immeuble</option>
              {form.immeubles.map((immeuble) => (
                <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>
                  {immeuble.nom}
                </option>
              ))}
            </select>
          </div>

          <div className="rp-form-group">
            <label htmlFor="resident-lot">Lot</label>
            <select
              id="resident-lot"
              value={form.lotId}
              onChange={(event) => onChange('lotId', event.target.value)}
            >
              <option value="">Selectionnez un lot</option>
              {selectableLots.map((lot) => (
                <option key={lot.id_lot} value={lot.id_lot}>
                  {lot.numero_lot}
                </option>
              ))}
            </select>
          </div>

          {selectedResident?.type === 'locataire' || form.type === 'locataire' ? (
            <div className="rp-form-group rp-form-group-full">
              <label htmlFor="resident-date-entree">Date d entree</label>
              <input
                id="resident-date-entree"
                type="date"
                value={form.dateEntree}
                onChange={(event) => onChange('dateEntree', event.target.value)}
              />
            </div>
          ) : null}
        </div>

        <div className="rp-form-note">
          Les comptes residents proviennent du module Utilisateurs et sont seulement relies ici au logement.
        </div>

        <div className="rp-modal-actions">
          <button className="rp-modal-cancel" type="button" onClick={onClose} disabled={loading}>
            Annuler
          </button>
          <button className="rp-modal-submit" type="button" onClick={onSubmit} disabled={loading}>
            {loading ? 'Enregistrement...' : mode === 'edit' ? 'Mettre a jour' : 'Affecter'}
          </button>
        </div>
      </div>
    </div>
  );
}
