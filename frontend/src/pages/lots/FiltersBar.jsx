export default function FiltersBar({
  search,
  type,
  immeubleId,
  status,
  totalLabel,
  immeubles,
  onSearchChange,
  onTypeChange,
  onImmeubleChange,
  onStatusChange,
}) {
  return (
    <div className="toolbar">
      <label className="srch" htmlFor="lot-search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          id="lot-search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Rechercher un lot..."
        />
      </label>

      <label className="flt" htmlFor="lot-type">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
        <select id="lot-type" value={type} onChange={(event) => onTypeChange(event.target.value)}>
          <option value="">Type</option>
          <option value="Appartement">Appartement</option>
          <option value="Commerce">Commerce</option>
          <option value="Parking">Parking</option>
          <option value="Cave">Cave</option>
          <option value="Autre">Autre</option>
        </select>
      </label>

      <label className="flt" htmlFor="lot-immeuble">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
        <select id="lot-immeuble" value={immeubleId} onChange={(event) => onImmeubleChange(event.target.value)}>
          <option value="">Immeuble</option>
          {immeubles.map((immeuble) => (
            <option key={immeuble.id_immeuble} value={String(immeuble.id_immeuble)}>
              {immeuble.nom}
            </option>
          ))}
        </select>
      </label>

      <label className="flt" htmlFor="lot-status">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        <select id="lot-status" value={status} onChange={(event) => onStatusChange(event.target.value)}>
          <option value="">Statut</option>
          <option value="libre">Libre</option>
          <option value="occupe">Occupé</option>
        </select>
      </label>

      <div className="tc">{totalLabel}</div>
    </div>
  );
}
