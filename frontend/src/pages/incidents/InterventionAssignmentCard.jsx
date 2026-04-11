import { useEffect, useMemo, useState } from 'react';
import { formatDateOnly } from './incidentTreatmentHelpers';

export default function InterventionAssignmentCard({
  incident,
  canAssign,
  canAddIntervention,
  isReadOnly,
  prestataires,
  prestatairesLoading,
  prestatairesUnavailable,
  currentUser,
  loading,
  onSubmit,
}) {
  const [prestataireId, setPrestataireId] = useState(incident.prestataire_id ? String(incident.prestataire_id) : '');
  const [dateIntervention, setDateIntervention] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    setPrestataireId(incident.prestataire_id ? String(incident.prestataire_id) : '');
  }, [incident.prestataire_id]);

  const selectedPrestataireName = useMemo(() => {
    if (!prestataireId) return '';
    return prestataires.find((candidate) => String(candidate.id) === String(prestataireId))?.name || '';
  }, [prestataireId, prestataires]);

  const title = canAssign ? 'Ajouter une intervention' : 'Intervention';
  const canSubmit = canAssign && !isReadOnly;

  return (
    <section className="itp-card">
      <div className="itp-card-header">
        <span className="itp-card-title">{title}</span>
      </div>

      <div className="itp-card-body">
        {canSubmit ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit({
                prestataireId,
                dateIntervention,
                note,
                selectedPrestataireName,
              });
            }}
          >
            <div className="itp-form-group">
              <label className="itp-field-label">Prestataire</label>

              {prestataires.length > 0 ? (
                <div className="itp-select-wrap">
                  <select
                    className="itp-select"
                    value={prestataireId}
                    onChange={(event) => setPrestataireId(event.target.value)}
                    disabled={loading || prestatairesLoading}
                    required
                  >
                    <option value="">
                      {prestatairesLoading ? 'Chargement...' : 'Selectionner un prestataire'}
                    </option>
                    {prestataires.map((prestataire) => (
                      <option key={prestataire.id} value={prestataire.id}>
                        {prestataire.name}
                      </option>
                    ))}
                  </select>
                  <svg className="itp-select-arrow" viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              ) : (
                <>
                  <input
                    className="itp-input"
                    type="number"
                    min="1"
                    placeholder="ID du prestataire"
                    value={prestataireId}
                    onChange={(event) => setPrestataireId(event.target.value)}
                    disabled={loading}
                    required
                  />
                  {prestatairesUnavailable && (
                    <div className="itp-field-help">
                      La liste des prestataires n'est pas exposee par l'API pour ce role. Saisissez l'identifiant du prestataire.
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="itp-grid-two">
              <div className="itp-form-group">
                <label className="itp-field-label">Date d'intervention</label>
                <input
                  className="itp-input"
                  type="date"
                  value={dateIntervention}
                  onChange={(event) => setDateIntervention(event.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="itp-form-group">
                <label className="itp-field-label">Prestataire actuel</label>
                <div className={`itp-static-field ${incident.prestataire ? 'has-value' : ''}`}>
                  {incident.prestataire?.name || 'Non assigne'}
                </div>
              </div>
            </div>

            <div className="itp-form-group">
              <label className="itp-field-label">Notes de l'intervention</label>
              <textarea
                className="itp-textarea"
                rows={4}
                placeholder="Instructions, details de planification ou note interne..."
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={loading}
              />
            </div>

            <div className="itp-inline-actions end">
              <button className="itp-primary-button" type="submit" disabled={loading || !prestataireId}>
                {loading ? 'Enregistrement...' : 'Enregistrer l\'intervention'}
              </button>
            </div>
          </form>
        ) : (
          <div className="itp-readonly-block">
            <div className="itp-section-label">Prestataire</div>
            <div className="itp-description-text">
              {incident.prestataire?.name || 'Aucun prestataire assigne'}
            </div>

            <div className="itp-section-label top-space">Derniere intervention</div>
            <div className="itp-description-text">
              {incident.interventions?.length
                ? `${formatDateOnly(incident.interventions[0].date_intervention || incident.interventions[0].created_at)} - ${
                    incident.interventions[0].description || 'Intervention enregistree'
                  }`
                : canAddIntervention && currentUser?.role === 'prestataire'
                ? 'Vous pouvez ajouter vos notes via les interventions deja prevues.'
                : 'Aucune intervention enregistree.'}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
