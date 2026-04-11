import { useState } from 'react';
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

export default function IncidentSummaryAside({
  incident,
  entries,
  canResolve,
  resolveLoading,
  onResolve,
}) {
  const [resolutionNote, setResolutionNote] = useState('');
  const status = getStatusMeta(incident.statut);
  const priority = getPriorityMeta(incident.priorite);
  const category = getCategoryMeta(incident.categorie);

  return (
    <aside className="itp-side-column">
      <section className="itp-card">
        <div className="itp-card-header">
          <span className="itp-card-title">Resume</span>
        </div>
        <div className="itp-summary-body">
          <SummaryRow label="Reference" value={formatIncidentReference(incident.id_incident)} accent />
          <SummaryRow
            label="Statut"
            value={
              <span className={`badge ${status.summaryClass}`}>
                <span className={`b-dot ${status.dotClass}`} />
                {status.label}
              </span>
            }
          />
          <SummaryRow
            label="Priorite"
            value={
              priority ? (
                <span className={`badge ${priority.badgeClass}`}>
                  <span className={`b-dot ${priority.dotClass}`} />
                  {priority.label}
                </span>
              ) : (
                '\u2014'
              )
            }
          />
          <SummaryRow
            label="Categorie"
            value={<span className={`badge ${category.badgeClass}`}>{category.label}</span>}
          />
          <SummaryRow label="Resident" value={formatResidentLabel(incident)} />
          <SummaryRow label="Immeuble" value={formatImmeubleLabel(incident)} />
          <SummaryRow label="Lot" value={formatLotLabel(incident)} />
          <SummaryRow label="Prestataire" value={incident.prestataire?.name || 'Non assigne'} />
          <SummaryRow label="Ouvert depuis" value={formatElapsedDays(incident.date_signalement || incident.created_at)} />
          <SummaryRow label="Date de creation" value={formatDateTime(incident.date_signalement || incident.created_at)} />
          <SummaryRow
            label="Historique"
            value={`${entries.length} etape${entries.length > 1 ? 's' : ''}`}
            noBorder
          />
        </div>
      </section>

      <section className="itp-card">
        <div className="itp-card-header">
          <span className="itp-card-title">Prestataire assigne</span>
        </div>
        <div className="itp-card-body">
          {incident.prestataire ? (
            <div className="itp-provider-card">
              <div className="itp-provider-avatar">{getInitials(incident.prestataire.name)}</div>
              <div className="itp-provider-info">
                <div className="itp-provider-name">{incident.prestataire.name}</div>
                <div className="itp-provider-role">Prestataire</div>
              </div>
            </div>
          ) : (
            <div className="itp-muted-note">Aucun prestataire n'est actuellement assigne.</div>
          )}
        </div>
      </section>

      <section className="itp-card">
        <div className="itp-card-header">
          <span className="itp-card-title">Actions</span>
        </div>
        <div className="itp-card-body">
          {canResolve ? (
            <div className="itp-action-stack">
              <textarea
                className="itp-textarea"
                rows={3}
                placeholder="Note de resolution"
                value={resolutionNote}
                onChange={(event) => setResolutionNote(event.target.value)}
              />
              <button
                className="itp-primary-button resolve full"
                type="button"
                disabled={resolveLoading || !resolutionNote.trim()}
                onClick={() => onResolve({ status: 'r\u00e9solu', resolutionNote: resolutionNote.trim() })}
              >
                {resolveLoading ? 'Enregistrement...' : 'Marquer comme resolu'}
              </button>
            </div>
          ) : (
            <div className="itp-muted-note">Aucune action supplementaire disponible pour ce role.</div>
          )}
        </div>
      </section>
    </aside>
  );
}

function SummaryRow({ label, value, accent = false, noBorder = false }) {
  return (
    <div className={`itp-summary-row ${noBorder ? 'no-border' : ''}`}>
      <span className="itp-summary-label">{label}</span>
      <span className={`itp-summary-value ${accent ? 'accent' : ''}`}>{value}</span>
    </div>
  );
}

function getInitials(name) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
