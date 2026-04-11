import { useEffect, useMemo, useState } from 'react';

const INITIAL_FORM = {
  search: '',
  id_locataire: '',
  date_entree: new Date().toISOString().slice(0, 10),
  date_sortie: '',
  note: '',
};

export default function AssignModal({
  open,
  lot,
  locataires,
  loading,
  loadingLocataires,
  errors,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(INITIAL_FORM);

  useEffect(() => {
    if (!open) return;
    setForm({
      ...INITIAL_FORM,
      date_entree: new Date().toISOString().slice(0, 10),
    });
  }, [open]);

  const availableLocataires = useMemo(() => {
    const query = form.search.trim().toLowerCase();
    return locataires.filter((locataire) => {
      const haystack = `${locataire.name} ${locataire.email}`.toLowerCase();
      return !query || haystack.includes(query);
    });
  }, [form.search, locataires]);

  const selectedLocataire = availableLocataires.find((entry) => entry.id === form.id_locataire)
    || locataires.find((entry) => entry.id === form.id_locataire)
    || null;

  if (!open) return null;

  const occupied = Boolean(lot?.proprietaire || (lot?.locataires || []).find((entry) => !entry.pivot?.date_sortie));

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit(form);
  };

  return (
    <div className="assign-overlay" role="presentation" onClick={onClose}>
      <div className="assign-modal" role="dialog" aria-modal="true" aria-labelledby="assign-modal-title" onClick={(event) => event.stopPropagation()}>
        <div className="modal-hd">
          <div className="mh-left">
            <div className="mh-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="22" y1="11" x2="16" y2="11" />
              </svg>
            </div>
            <div>
              <div className="mh-title" id="assign-modal-title">Affecter un locataire</div>
              <div className="mh-sub">Associer un résident à un lot disponible</div>
            </div>
          </div>

          <button className="close-btn" type="button" onClick={onClose} aria-label="Fermer">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {errors.general ? <div className="lot-modal__alert">{errors.general}</div> : null}

            <div>
              <div className="section-label">Lot</div>
              <div className="fg">
                <label>Lot sélectionné</label>
                <div className={`sel-mock focused ${occupied ? 'is-disabled' : ''}`}>
                  {lot ? `${lot.type || 'Lot'} ${lot.numero_lot} — ${lot.immeuble?.nom || 'Immeuble'}` : 'Lot non défini'}
                </div>
              </div>
              {lot ? (
                <div className="lot-preview">
                  <div className="lot-badge">{lot.numero_lot}</div>
                  <div>
                    <div className="lp-name">{`${lot.type || 'Lot'} ${lot.numero_lot}`}</div>
                    <div className="lp-meta">
                      {`${lot.immeuble?.nom || 'Immeuble'} · ${lot.surface ? `${lot.surface} m²` : 'Surface non renseignée'}`}
                    </div>
                  </div>
                  <div className={`lp-status ${occupied ? 'occupied' : ''}`}>{occupied ? 'Occupé' : 'Libre'}</div>
                </div>
              ) : null}
            </div>

            <div className="divider" />

            <div>
              <div className="section-label">Locataire</div>
              <div className="fg">
                <label htmlFor="tenant-search">Rechercher un locataire</label>
                <div className="sel-wrap">
                  <input
                    id="tenant-search"
                    className="search-select"
                    name="search"
                    value={form.search}
                    onChange={handleChange}
                    placeholder="Nom ou email..."
                    disabled={loading || loadingLocataires || occupied}
                  />
                </div>
              </div>
              <div className="fg">
                <label htmlFor="id_locataire">Sélectionner le locataire</label>
                <div className="sel-wrap">
                  <select
                    id="id_locataire"
                    name="id_locataire"
                    className={`real-select ${form.id_locataire ? 'filled' : ''}`}
                    value={form.id_locataire}
                    onChange={handleChange}
                    disabled={loading || loadingLocataires || occupied}
                  >
                    <option value="">
                      {loadingLocataires ? 'Chargement...' : availableLocataires.length === 0 ? 'Aucun locataire disponible' : 'Choisir un locataire'}
                    </option>
                    {availableLocataires.map((locataire) => (
                      <option key={locataire.id} value={locataire.id}>
                        {`${locataire.name} — ${locataire.email}`}
                      </option>
                    ))}
                  </select>
                  <svg className="arr" viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
                {errors.id_locataire ? <div className="hint error">{errors.id_locataire}</div> : null}
                {!loadingLocataires && availableLocataires.length === 0 ? (
                  <div className="hint">Aucun locataire disponible</div>
                ) : null}
              </div>
              {selectedLocataire ? (
                <div className="tenant-preview">
                  <div className="t-av">{selectedLocataire.initials}</div>
                  <div>
                    <div className="t-name">{selectedLocataire.name}</div>
                    <div className="t-meta">{selectedLocataire.email}</div>
                  </div>
                  <div className="t-role">Locataire</div>
                </div>
              ) : null}
            </div>

            <div className="divider" />

            <div>
              <div className="section-label">Période de location</div>
              <div className="date-grid">
                <div className="fg">
                  <label htmlFor="date_entree">Date d'entrée</label>
                  <input
                    id="date_entree"
                    className="date-input"
                    name="date_entree"
                    type="date"
                    value={form.date_entree}
                    onChange={handleChange}
                    disabled={loading || occupied}
                  />
                  {errors.date_entree ? <div className="hint error">{errors.date_entree}</div> : null}
                </div>
                <div className="fg">
                  <label htmlFor="date_sortie">Date de sortie <span className="label-note">(optionnel)</span></label>
                  <input
                    id="date_sortie"
                    className="date-input"
                    name="date_sortie"
                    type="date"
                    value={form.date_sortie}
                    onChange={handleChange}
                    disabled={loading || occupied}
                  />
                  {errors.date_sortie ? <div className="hint error">{errors.date_sortie}</div> : null}
                </div>
              </div>
              <div className="hint">Laissez la date de sortie vide pour un bail à durée indéterminée.</div>
            </div>

            <div className="fg">
              <label htmlFor="note">Note <span className="label-note">(optionnel)</span></label>
              <textarea
                id="note"
                className="note-input"
                name="note"
                value={form.note}
                onChange={handleChange}
                placeholder="Ajouter une note ou remarque sur cette affectation..."
                disabled={loading || occupied}
                rows={3}
              />
            </div>

            <div className="summary-box">
              <div className="sum-row">
                <span className="sum-lbl">Lot</span>
                <span className="sum-val">{lot ? `${lot.type || 'Lot'} ${lot.numero_lot}${lot.surface ? ` · ${lot.surface} m²` : ''}` : '—'}</span>
              </div>
              <div className="sum-row">
                <span className="sum-lbl">Locataire</span>
                <span className="sum-val">{selectedLocataire?.name || 'Non défini'}</span>
              </div>
              <div className="sum-row">
                <span className="sum-lbl">Entrée</span>
                <span className="sum-val blue">{form.date_entree || 'Non définie'}</span>
              </div>
              <div className="sum-row">
                <span className="sum-lbl">Sortie</span>
                <span className="sum-val muted">{form.date_sortie || 'Non définie'}</span>
              </div>
            </div>
          </div>

          <div className="modal-ft">
            <button className="btn-cancel" type="button" onClick={onClose}>Annuler</button>
            <button
              className="btn-save"
              type="submit"
              disabled={loading || loadingLocataires || occupied || !selectedLocataire}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {loading ? 'Enregistrement...' : "Enregistrer l'affectation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
