import { useEffect, useMemo, useState } from 'react';
import { formatDateOnly } from './incidentTreatmentHelpers';

export default function InterventionAssignmentCard({
  incident,
  canAssign,
  canAddIntervention,
  canSubmitTreatment,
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
  const [workDescription, setWorkDescription] = useState('');
  const [serviceCost, setServiceCost] = useState('');
  const [statusSuggestion, setStatusSuggestion] = useState('terminee');

  useEffect(() => {
    setPrestataireId(incident.prestataire_id ? String(incident.prestataire_id) : '');
  }, [incident.prestataire_id]);

  const selectedPrestataireName = useMemo(() => {
    if (!prestataireId) return '';
    return prestataires.find((candidate) => String(candidate.id) === String(prestataireId))?.name || '';
  }, [prestataireId, prestataires]);

  const isPrestataire = currentUser?.role === 'prestataire';
  const title = canAssign ? 'Affecter un prestataire' : (isPrestataire ? 'Mon intervention' : 'Intervention');
  const canSubmit = canAssign && !isReadOnly;
  const showTreatmentForm = canSubmitTreatment && !isReadOnly && isPrestataire;
  const isPendingValidation = isPrestataire && incident.statut === 'en_attente_validation_admin';
  const isCorrectionNeeded = isPrestataire && incident.statut === 'correction_demandee';

  return (
    <section className="itp-card">
      <div className="itp-card-header">
        <span className="itp-card-title">{title}</span>
      </div>

      <div className="itp-card-body">
        {isPendingValidation && (
          <div style={{ padding: '10px 14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, marginBottom: 16, fontSize: 13, color: '#1e40af' }}>
            Votre intervention a été soumise et est en attente de validation par l'administrateur.
          </div>
        )}
        {isCorrectionNeeded && incident.note && (
          <div style={{ padding: '10px 14px', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, marginBottom: 16, fontSize: 13, color: '#9a3412' }}>
            <strong>Correction demandée :</strong> {incident.note}
          </div>
        )}
        {showTreatmentForm ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit({
                treatment: true,
                prestataireId: String(currentUser.id),
                dateIntervention,
                note,
                workDescription,
                serviceCost,
                statusSuggestion,
              });
            }}
          >
            <div className="itp-grid-two">
              <div className="itp-form-group">
                <label className="itp-field-label">Date d'intervention</label>
                <input
                  className="itp-input"
                  type="date"
                  value={dateIntervention}
                  onChange={(event) => setDateIntervention(event.target.value)}
                  disabled={loading}
                  required
                />
              </div>

              <div className="itp-form-group">
                <label className="itp-field-label">Statut proposé</label>
                <div className="itp-select-wrap">
                  <select
                    className="itp-select"
                    value={statusSuggestion}
                    onChange={(event) => setStatusSuggestion(event.target.value)}
                    disabled={loading}
                  >
                    <option value="en_cours">En cours</option>
                    <option value="terminee">Terminée</option>
                  </select>
                  <svg className="itp-select-arrow" viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="itp-form-group">
              <label className="itp-field-label">Travaux réalisés</label>
              <textarea
                className="itp-textarea"
                rows={4}
                placeholder="Décrivez l'intervention réalisée, les réparations et le résultat constaté..."
                value={workDescription}
                onChange={(event) => setWorkDescription(event.target.value)}
                disabled={loading}
                required
              />
            </div>

            <div className="itp-grid-two">
              <div className="itp-form-group">
                <label className="itp-field-label">Coût du service</label>
                <input
                  className="itp-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={serviceCost}
                  onChange={(event) => setServiceCost(event.target.value)}
                  disabled={loading}
                  placeholder="0.00"
                />
              </div>

              <div className="itp-form-group">
                <label className="itp-field-label">Prestataire</label>
                <div className="itp-static-field has-value">{currentUser?.name || incident.prestataire?.name || 'Prestataire'}</div>
              </div>
            </div>

            <div className="itp-form-group">
              <label className="itp-field-label">Notes</label>
              <textarea
                className="itp-textarea"
                rows={3}
                placeholder="Observations, pièces à prévoir, suite recommandée..."
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={loading}
              />
            </div>

            <div className="itp-inline-actions end">
              <button className="itp-primary-button" type="submit" disabled={loading || !dateIntervention || !workDescription.trim()}>
                {loading ? 'Soumission…' : isCorrectionNeeded ? 'Soumettre la correction' : 'Soumettre pour validation admin'}
              </button>
            </div>
          </form>
        ) : canSubmit ? (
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
                {loading ? 'Enregistrement...' : 'Affecter le prestataire'}
              </button>
            </div>
          </form>
        ) : (
          <div className="itp-readonly-block">
            <div className="itp-section-label">Prestataire</div>
            <div className="itp-description-text">
              {incident.prestataire?.name || 'Aucun prestataire assigné'}
            </div>

            <div className="itp-section-label top-space">
              {isPendingValidation ? 'Intervention soumise' : 'Dernière intervention'}
            </div>
            <div className="itp-description-text">
              {incident.interventions?.length
                ? `${formatDateOnly(incident.interventions[0].date_intervention || incident.interventions[0].created_at)} — ${
                    incident.interventions[0].description || 'Intervention enregistrée'
                  }`
                : canAddIntervention && isPrestataire
                ? 'Utilisez le formulaire ci-dessus pour soumettre votre intervention.'
                : 'Aucune intervention enregistrée.'}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
