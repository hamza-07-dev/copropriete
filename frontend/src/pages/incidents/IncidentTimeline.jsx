import { formatDateTime } from './incidentTreatmentHelpers';

export default function IncidentTimeline({ entries }) {
  return (
    <section className="itp-card">
      <div className="itp-card-header">
        <span className="itp-card-title">Historique</span>
      </div>

      <div className="itp-timeline">
        {entries.length ? (
          entries.map((entry, index) => (
            <div className="itp-timeline-item" key={entry.id}>
              <div className="itp-timeline-left">
                <div className={`itp-timeline-dot ${entry.type}`}>{renderTimelineIcon(entry.type)}</div>
                {index < entries.length - 1 && <div className="itp-timeline-line" />}
              </div>

              <div className="itp-timeline-body">
                <div className="itp-timeline-header">
                  <span className="itp-timeline-title">{entry.title}</span>
                  <span className="itp-timeline-time">{formatDateTime(entry.date)}</span>
                </div>
                <div className="itp-timeline-actor">{entry.actor}</div>
                {entry.note && <div className="itp-timeline-note">{entry.note}</div>}
                {entry.badge && <span className="itp-timeline-badge">{entry.badge}</span>}
              </div>
            </div>
          ))
        ) : (
          <div className="itp-empty-history">Aucun historique detaille disponible pour cet incident.</div>
        )}
      </div>
    </section>
  );
}

function renderTimelineIcon(type) {
  if (type === 'resolved') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }

  if (type === 'intervention' || type === 'assignment') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    );
  }

  if (type === 'reported') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
