export default function SearchBar({
  search,
  status,
  totalLabel,
  onSearchChange,
  onStatusChange,
}) {
  return (
    <div className="toolbar">
      <label className="srch" htmlFor="immeuble-search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          id="immeuble-search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Rechercher un immeuble..."
        />
      </label>

      <label className="flt" htmlFor="immeuble-status">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
        <select id="immeuble-status" value={status} onChange={(event) => onStatusChange(event.target.value)}>
          <option value="">Statut</option>
          <option value="actif">Actif</option>
          <option value="travaux">Travaux</option>
          <option value="inactif">Inactif</option>
        </select>
      </label>

      <div className="tc">{totalLabel}</div>
    </div>
  );
}
