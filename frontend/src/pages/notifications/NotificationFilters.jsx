export default function NotificationFilters({
  statusFilter,
  typeFilter,
  unreadCount,
  onStatusChange,
  onTypeChange,
}) {
  return (
    <div className="np-filter-bar">
      <div className="np-seg">
        <button
          className={`np-seg-btn${statusFilter === 'all' ? ' on' : ''}`}
          type="button"
          onClick={() => onStatusChange('all')}
        >
          Toutes
        </button>
        <button
          className={`np-seg-btn${statusFilter === 'unread' ? ' on' : ''}`}
          type="button"
          onClick={() => onStatusChange('unread')}
        >
          Non lues
        </button>
        <button
          className={`np-seg-btn${statusFilter === 'read' ? ' on' : ''}`}
          type="button"
          onClick={() => onStatusChange('read')}
        >
          Lues
        </button>
      </div>

      <label className="np-flt">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
        <select value={typeFilter} onChange={(event) => onTypeChange(event.target.value)} aria-label="Categorie">
          <option value="all">Categorie</option>
          <option value="incident">Incidents</option>
          <option value="paiement">Paiements</option>
          <option value="message">Messages</option>
          <option value="document">Documents</option>
          <option value="annonce">Annonces</option>
          <option value="systeme">Systeme</option>
        </select>
      </label>

      <div className="np-unread-count">
        Non lues <span className="np-unread-badge">{unreadCount}</span>
      </div>
    </div>
  );
}
