export default function FilterBar({
  search,
  typeFilter,
  yearFilter,
  totalCount,
  years,
  onSearchChange,
  onTypeChange,
  onYearChange,
}) {
  return (
    <div className="toolbar">
      <label className="srch">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Rechercher un document…"
          aria-label="Rechercher un document"
        />
      </label>

      <div className="seg">
        <button className={`seg-btn ${typeFilter === '' ? 'on' : ''}`} type="button" onClick={() => onTypeChange('')}>Tous</button>
        <button className={`seg-btn ${typeFilter === 'reglement' ? 'on' : ''}`} type="button" onClick={() => onTypeChange('reglement')}>Règlement</button>
        <button className={`seg-btn ${typeFilter === 'assemblee' ? 'on' : ''}`} type="button" onClick={() => onTypeChange('assemblee')}>Assemblée</button>
        <button className={`seg-btn ${typeFilter === 'finances' ? 'on' : ''}`} type="button" onClick={() => onTypeChange('finances')}>Finances</button>
      </div>

      <label className={`flt ${typeFilter ? 'active' : ''}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>
        <select value={typeFilter} onChange={(event) => onTypeChange(event.target.value)} aria-label="Filtrer par type">
          <option value="">Type</option>
          <option value="reglement">Règlement</option>
          <option value="assemblee">Assemblée</option>
          <option value="pv">PV</option>
          <option value="finances">Finances</option>
          <option value="maintenance">Maintenance</option>
          <option value="assurance">Assurance</option>
        </select>
      </label>

      <div className="flt">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>
        Utilisateur
      </div>

      <label className={`flt ${yearFilter ? 'active' : ''}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
        <select value={yearFilter} onChange={(event) => onYearChange(event.target.value)} aria-label="Filtrer par année">
          <option value="">Année</option>
          {years.map((year) => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
      </label>

      <div className="tc">{`${totalCount} documents`}</div>
    </div>
  );
}
