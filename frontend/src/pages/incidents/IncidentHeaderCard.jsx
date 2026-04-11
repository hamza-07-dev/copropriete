import {
  formatDateTime,
  formatElapsedDays,
  formatImmeubleLabel,
  formatIncidentReference,
  formatLotLabel,
  formatResidentLabel,
  getCategoryMeta,
  getPriorityMeta,
  getStatusMeta,
} from './incidentTreatmentHelpers';

export default function IncidentHeaderCard({ incident }) {
  const category = getCategoryMeta(incident.categorie);
  const priority = getPriorityMeta(incident.priorite);
  const status = getStatusMeta(incident.statut);

  return (
    <section className="itp-card">
      <div className="itp-header-card-top">
        <div className="itp-header-badges">
          <span className="itp-reference-pill">{formatIncidentReference(incident.id_incident)}</span>
          <span className={`cat-badge ${category.badgeClass}`}>{category.label}</span>
          {priority && (
            <span className={`prio-badge ${priority.badgeClass}`}>
              <span className={`p-dot ${priority.dotClass}`} />
              {priority.label}
            </span>
          )}
          <span className={`stat-badge ${status.badgeClass}`}>
            <span className={`s-dot ${status.dotClass}`} />
            {status.label}
          </span>
        </div>

        <div className="itp-header-title">{incident.titre || incident.description || 'Incident'}</div>
        <div className="itp-location-row">
          <span>{formatImmeubleLabel(incident)}</span>
          <span className="itp-separator">-</span>
          <span>{formatLotLabel(incident)}</span>
        </div>
      </div>

      <div className="itp-meta-grid">
        <div className="itp-meta-item">
          <div className="itp-meta-label">Declare par</div>
          <div className="itp-meta-value">
            <div className="itp-meta-avatar">{getInitials(formatResidentLabel(incident))}</div>
            {formatResidentLabel(incident)}
          </div>
        </div>

        <div className="itp-meta-item">
          <div className="itp-meta-label">Date de signalement</div>
          <div className="itp-meta-value">{formatDateTime(incident.date_signalement || incident.created_at)}</div>
        </div>

        <div className="itp-meta-item">
          <div className="itp-meta-label">Temps ecoule</div>
          <div className="itp-meta-value emphasis">{formatElapsedDays(incident.date_signalement || incident.created_at)}</div>
        </div>
      </div>
    </section>
  );
}

function getInitials(name) {
  if (!name || name === '\u2014') return 'NA';
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
