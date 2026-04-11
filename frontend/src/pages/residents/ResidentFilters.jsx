export default function ResidentFilters({
  count,
  filters,
  immeubles,
  onChange,
}) {
  return (
    <div className="rp-toolbar">
      <label className="rp-srch">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          value={filters.search}
          onChange={(event) => onChange('search', event.target.value)}
          placeholder="Rechercher par nom ou email..."
        />
      </label>

      <div className="rp-seg">
        <button className={`rp-seg-btn${filters.type === 'all' ? ' on' : ''}`} type="button" onClick={() => onChange('type', 'all')}>
          Tous
        </button>
        <button className={`rp-seg-btn${filters.type === 'proprietaire' ? ' on' : ''}`} type="button" onClick={() => onChange('type', 'proprietaire')}>
          Proprietaires
        </button>
        <button className={`rp-seg-btn${filters.type === 'locataire' ? ' on' : ''}`} type="button" onClick={() => onChange('type', 'locataire')}>
          Locataires
        </button>
      </div>

      <label className="rp-flt">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
        <select value={filters.immeuble} onChange={(event) => onChange('immeuble', event.target.value)}>
          <option value="all">Immeuble</option>
          {immeubles.map((immeuble) => (
            <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>
              {immeuble.nom}
            </option>
          ))}
        </select>
      </label>

      <label className="rp-flt">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <select value={filters.status} onChange={(event) => onChange('status', event.target.value)}>
          <option value="all">Statut</option>
          <option value="active">Actif</option>
          <option value="pending">En attente</option>
          <option value="inactive">Inactif</option>
        </select>
      </label>

      <div className="rp-tc">{count} residents</div>
    </div>
  );
}
