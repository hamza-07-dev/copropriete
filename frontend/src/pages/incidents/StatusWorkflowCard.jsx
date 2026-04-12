import { useMemo, useState } from 'react';
import { getStatusMeta } from './incidentTreatmentHelpers';

const STATUS_SEQUENCE = ['signal\u00e9', 'en_cours', 'en_attente_validation_admin', 'correction_demandee', 'r\u00e9solu'];

export default function StatusWorkflowCard({
  incident,
  canEditStatus,
  canResolve,
  isReadOnly,
  isPrestataire,
  loading,
  onChangeStatus,
}) {
  const [resolutionNote, setResolutionNote] = useState('');
  const currentIndex = STATUS_SEQUENCE.indexOf(incident.statut);

  const availableButtons = useMemo(() => {
    if (!canEditStatus || isReadOnly) return [];
    if (isPrestataire) return ['r\u00e9solu'];
    return STATUS_SEQUENCE;
  }, [canEditStatus, isPrestataire, isReadOnly]);

  return (
    <section className="itp-card">
      <div className="itp-card-header">
        <span className="itp-card-title">Changer le statut</span>
      </div>
      <div className="itp-card-body">
        <div className="itp-status-flow">
          {STATUS_SEQUENCE.map((status, index) => {
            const meta = getStatusMeta(status);
            const stateClass =
              index < currentIndex ? 'done' : index === currentIndex ? 'active' : 'todo';

            return (
              <div className="itp-status-step-group" key={status}>
                <div className="itp-status-step">
                  <div className={`itp-status-circle ${stateClass}`}>
                    {renderStatusIcon(status)}
                  </div>
                  <span className={`itp-status-label ${stateClass}`}>{meta.label}</span>
                </div>
                {index < STATUS_SEQUENCE.length - 1 && (
                  <div className={`itp-status-line ${index < currentIndex ? 'done' : 'todo'}`} />
                )}
              </div>
            );
          })}
        </div>

        {canEditStatus && !isReadOnly ? (
          <>
            <div className="itp-status-buttons">
              {availableButtons.map((status) => {
                const meta = getStatusMeta(status);
                const isActive = incident.statut === status;
                const requiresResolution = status === 'r\u00e9solu';

                return (
                  <button
                    key={status}
                    className={`itp-status-button ${isActive ? 'active' : ''} ${
                      requiresResolution ? 'resolve' : ''
                    }`}
                    type="button"
                    disabled={loading || isActive}
                    onClick={() => {
                      if (requiresResolution) return;
                      onChangeStatus({ status });
                    }}
                  >
                    {renderStatusIcon(status)}
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {canResolve && incident.statut !== 'r\u00e9solu' && (
              <div className="itp-resolution-box">
                <label htmlFor="resolution-note" className="itp-field-label">
                  Note de resolution
                </label>
                <textarea
                  id="resolution-note"
                  className="itp-textarea"
                  rows={3}
                  placeholder="Decrivez la solution apportee..."
                  value={resolutionNote}
                  onChange={(event) => setResolutionNote(event.target.value)}
                />
                <div className="itp-inline-actions">
                  <button
                    className="itp-primary-button resolve"
                    type="button"
                    disabled={loading || !resolutionNote.trim()}
                    onClick={() => onChangeStatus({ status: 'r\u00e9solu', resolutionNote: resolutionNote.trim() })}
                  >
                    {loading ? 'Enregistrement...' : 'Marquer comme resolu'}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="itp-muted-note">Consultation seule pour ce role.</div>
        )}

        {incident.note_resolution && (
          <div className="itp-detail-note">
            <div className="itp-section-label">Resolution enregistree</div>
            <div className="itp-description-text">{incident.note_resolution}</div>
          </div>
        )}
      </div>
    </section>
  );
}

function renderStatusIcon(status) {
  if (status === 'signal\u00e9') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  }

  if (status === 'en_cours') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
