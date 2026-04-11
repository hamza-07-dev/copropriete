export default function FiltersBar({
  search,
  statusFilter,
  monthFilter,
  totalCount,
  onSearchChange,
  onStatusChange,
  onMonthChange,
}) {
  return (
    <div className="toolbar">
      <label className="srch">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Rechercher un paiement…"
          aria-label="Rechercher un paiement"
        />
      </label>

      <div className="seg">
        <button className={`seg-btn ${statusFilter === '' ? 'on' : ''}`} type="button" onClick={() => onStatusChange('')}>Tous</button>
        <button className={`seg-btn ${statusFilter === 'paye' ? 'on' : ''}`} type="button" onClick={() => onStatusChange('paye')}>Payé</button>
        <button className={`seg-btn ${statusFilter === 'en_attente' ? 'on' : ''}`} type="button" onClick={() => onStatusChange('en_attente')}>En attente</button>
        <button className={`seg-btn ${statusFilter === 'impaye' ? 'on' : ''}`} type="button" onClick={() => onStatusChange('impaye')}>En retard</button>
      </div>

      <label className="flt active">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
        <input type="month" value={monthFilter} onChange={(event) => onMonthChange(event.target.value)} aria-label="Filtrer par mois" />
      </label>

      <div className="tc">{`${totalCount} paiements`}</div>
    </div>
  );
}
