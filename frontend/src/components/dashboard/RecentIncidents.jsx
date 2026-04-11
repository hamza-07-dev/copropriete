import { Link } from 'react-router-dom';

const STATUS_MAP = {
  signale: { label: 'Signalé', color: '#b45309', background: '#fff7ed', dot: '#f59e0b' },
  en_cours: { label: 'En cours', color: '#1d4ed8', background: '#eff6ff', dot: '#3b82f6' },
  resolu: { label: 'Résolu', color: '#047857', background: '#ecfdf5', dot: '#10b981' },
};

export default function RecentIncidents({
  incidents,
  loading,
  title,
  emptyText,
  viewAllTo = '/incidents',
}) {
  return (
    <section className="dashboard-panel">
      <header className="dashboard-panel__header">
        <div>
          <h2 className="dashboard-panel__title">{title}</h2>
          <p className="dashboard-panel__subtitle">Les derniers éléments nécessitant votre attention.</p>
        </div>
        <Link className="dashboard-panel__link" to={viewAllTo}>
          Voir tout
        </Link>
      </header>

      {loading ? (
        <div className="dashboard-list">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="dashboard-list__item dashboard-list__item--static">
              <div className="dashboard-list__chips">
                <span className="dashboard-skeleton dashboard-skeleton--chip" />
                <span className="dashboard-skeleton dashboard-skeleton--chip dashboard-skeleton--chip-wide" />
              </div>
              <span className="dashboard-skeleton dashboard-skeleton--line" />
              <span className="dashboard-skeleton dashboard-skeleton--line dashboard-skeleton--line-short" />
            </div>
          ))}
        </div>
      ) : incidents.length === 0 ? (
        <EmptyState text={emptyText} />
      ) : (
        <div className="dashboard-list">
          {incidents.map((incident, index) => {
            const status = STATUS_MAP[normalizeStatus(incident.statut)] ?? STATUS_MAP.signale;
            const userName =
              incident.utilisateur?.name
              || `${incident.utilisateur?.prenom || ''} ${incident.utilisateur?.nom || ''}`.trim()
              || null;
            const immeubleName = incident.lot?.immeuble?.nom || incident.immeuble?.nom || null;
            const itemKey = incident.id_incident ?? `incident-${index}`;

            return (
              <Link
                key={itemKey}
                className="dashboard-list__item"
                to={incident.id_incident ? `/incidents/${incident.id_incident}` : viewAllTo}
              >
                <div className="dashboard-list__chips">
                  <span
                    className="dashboard-list__status"
                    style={{
                      '--status-bg': status.background,
                      '--status-color': status.color,
                      '--status-dot': status.dot,
                    }}
                  >
                    <span className="dashboard-list__status-dot" />
                    {status.label}
                  </span>
                  {incident.categorie ? (
                    <span className="dashboard-list__chip">{incident.categorie}</span>
                  ) : null}
                </div>

                <p className="dashboard-list__description">
                  {incident.description || incident.titre || 'Incident sans description.'}
                </p>

                <div className="dashboard-list__meta">
                  {userName ? <span>{userName}</span> : null}
                  {incident.lot?.numero_lot ? <span>Lot {incident.lot.numero_lot}</span> : null}
                  {immeubleName ? <span>{immeubleName}</span> : null}
                  <span>{formatDate(incident.date_signalement || incident.created_at)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

function EmptyState({ text }) {
  return (
    <div className="dashboard-empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
      <p>{text}</p>
    </div>
  );
}

function formatDate(value) {
  if (!value) return 'Date indisponible';

  return new Date(value).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function normalizeStatus(value) {
  if (!value) return '';

  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}
