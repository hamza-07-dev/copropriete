import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  addIntervention,
  affecterIncident,
  getIncident,
  rejectIntervention,
  resoudreIncident,
  updateIncident,
  validateIntervention,
} from '../../services/incidentService';
import { getBudget, getBudgets } from '../../services/budgetService';
import { getUsers } from '../../services/userService';
import IncidentHeaderCard from './IncidentHeaderCard';
import IncidentSummaryAside from './IncidentSummaryAside';
import IncidentTimeline from './IncidentTimeline';
import InterventionAssignmentCard from './InterventionAssignmentCard';
import StatusWorkflowCard from './StatusWorkflowCard';
import {
  buildIncidentUpdatePayload,
  buildTimelineEntries,
  formatIncidentReference,
  getStatusMeta,
} from './incidentTreatmentHelpers';
import './incidents.css';

const STATUS_KEYS = {
  reported: 'signal\u00e9',
  inProgress: 'en_cours',
  waitingAdminValidation: 'en_attente_validation_admin',
  resolved: 'r\u00e9solu',
};

const INTERVENTION_STATUS_KEYS = {
  planned: 'planifi\u00e9e',
};

export default function IncidentTreatmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdminOrSyndic, isComptable } = useAuth();
  const canReview = isAdminOrSyndic || isComptable; // validate / reject interventions

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alert, setAlert] = useState(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [assignmentSubmitting, setAssignmentSubmitting] = useState(false);
  const [prestataires, setPrestataires] = useState([]);
  const [prestatairesLoading, setPrestatairesLoading] = useState(false);
  const [prestatairesUnavailable, setPrestatairesUnavailable] = useState(false);
  const [reviewSubmittingId, setReviewSubmittingId] = useState(null);
  const [validationBudgetId, setValidationBudgetId] = useState('');
  const [validationBudgetItemId, setValidationBudgetItemId] = useState('');
  const [validationBudgets, setValidationBudgets] = useState([]);
  const [validationBudgetItems, setValidationBudgetItems] = useState([]);
  const [loadingValidationBudgets, setLoadingValidationBudgets] = useState(false);
  const [loadingValidationItems, setLoadingValidationItems] = useState(false);

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const { data } = await getIncident(id);
      setIncident(data.data);
    } catch (err) {
      const status = err.response?.status;
      if (status === 403) {
        setError('Vous n\u2019avez pas acc\u00e8s \u00e0 cet incident.');
      } else if (status === 404) {
        setError('Incident introuvable.');
      } else {
        setError(err.response?.data?.message || 'Impossible de charger l\u2019incident.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  useEffect(() => {
    if (!isAdminOrSyndic) return;

    let active = true;

    const loadPrestataires = async () => {
      setPrestatairesLoading(true);
      try {
        const users = await fetchAllUsers();
        if (!active) return;

        const filtered = users.filter((candidate) => {
          const roleName = candidate.role?.nom_role || candidate.role;
          return roleName === 'prestataire';
        });

        setPrestataires(filtered);
        setPrestatairesUnavailable(false);
      } catch {
        if (!active) return;
        setPrestataires([]);
        setPrestatairesUnavailable(true);
      } finally {
        if (active) setPrestatairesLoading(false);
      }
    };

    loadPrestataires();

    return () => {
      active = false;
    };
  }, [isAdminOrSyndic]);

  // Load active budgets for the immeuble when there are interventions waiting for review
  useEffect(() => {
    if (!canReview || !incident) return;

    const hasPending = (incident.interventions || []).some((i) => i.statut === 'soumise');
    if (!hasPending) return;

    const immeubleId = incident.lot?.immeuble?.id_immeuble;
    if (!immeubleId) return;

    setLoadingValidationBudgets(true);
    getBudgets({ immeuble_id: immeubleId, statut: 'active', per_page: 50 })
      .then((res) => {
        const list = res.data.data?.data || [];
        setValidationBudgets(list);
        if (list.length === 1) setValidationBudgetId(String(list[0].id));
      })
      .catch(() => setValidationBudgets([]))
      .finally(() => setLoadingValidationBudgets(false));
  }, [canReview, incident]);

  // When admin picks a budget, load its items
  useEffect(() => {
    if (!validationBudgetId) { setValidationBudgetItems([]); setValidationBudgetItemId(''); return; }
    setLoadingValidationItems(true);
    getBudget(validationBudgetId)
      .then((res) => setValidationBudgetItems(res.data.data?.items || []))
      .catch(() => setValidationBudgetItems([]))
      .finally(() => setLoadingValidationItems(false));
  }, [validationBudgetId]);

  const permissions = useMemo(() => {
    const incidentAssignedToUser = Number(incident?.prestataire_id) === Number(user?.id);
    const readOnlyResident = user?.role === 'locataire' || user?.role === 'proprietaire';

    return {
      canEditStatus:
        !!incident &&
        isAdminOrSyndic,
      canAssign:
        !!incident &&
        isAdminOrSyndic &&
        incident.statut !== STATUS_KEYS.resolved,
      canResolve:
        !!incident &&
        incident.statut !== STATUS_KEYS.resolved &&
        incident.statut !== STATUS_KEYS.waitingAdminValidation &&
        isAdminOrSyndic,
      canAddIntervention:
        !!incident &&
        incident.statut !== STATUS_KEYS.resolved &&
        incident.statut !== STATUS_KEYS.waitingAdminValidation &&
        (isAdminOrSyndic || (user?.role === 'prestataire' && incidentAssignedToUser)),
      canSubmitTreatment:
        !!incident &&
        user?.role === 'prestataire' &&
        incidentAssignedToUser &&
        incident.statut !== STATUS_KEYS.resolved &&
        incident.statut !== STATUS_KEYS.waitingAdminValidation,
      canReviewInterventions:
        !!incident &&
        canReview,
      readOnly: readOnlyResident,
    };
  }, [incident, isAdminOrSyndic, canReview, user]);

  const timelineEntries = useMemo(() => buildTimelineEntries(incident), [incident]);
  const submittedInterventions = useMemo(() => {
    if (!incident || !canReview) return [];
    return (incident.interventions || []).filter((intervention) => intervention.statut === 'soumise');
  }, [incident, canReview]);

  const handleStatusChange = async ({ status, resolutionNote, note }) => {
    if (!incident) return;

    setStatusSubmitting(true);
    setAlert(null);

    try {
      if (status === STATUS_KEYS.resolved) {
        await resoudreIncident(incident.id_incident, {
          note_resolution: resolutionNote,
        });
      } else if (user?.role === 'prestataire') {
        await updateIncident(incident.id_incident, {
          statut: status,
          note: note || incident.note || null,
        });
      } else {
        await updateIncident(incident.id_incident, buildIncidentUpdatePayload(incident, status));
      }

      await loadIncident();
      setAlert({ type: 'success', message: 'Le statut de l\u2019incident a \u00e9t\u00e9 mis \u00e0 jour.' });
    } catch (err) {
      setAlert({
        type: 'error',
        message: err.response?.data?.message || 'La mise \u00e0 jour du statut a \u00e9chou\u00e9.',
      });
    } finally {
      setStatusSubmitting(false);
    }
  };

  const handleAssign = async (form) => {
    if (!incident) return;

    setAssignmentSubmitting(true);
    setAlert(null);

    try {
      if (form.treatment) {
        await addIntervention(incident.id_incident, {
          description: form.workDescription?.trim(),
          date_intervention: form.dateIntervention,
          statut: 'soumise',
          cout: form.serviceCost ? Number(form.serviceCost) : null,
          notes: form.note?.trim() || null,
          status_suggestion: form.statusSuggestion,
        });
      } else {
        await affecterIncident(incident.id_incident, {
          prestataire_id: Number(form.prestataireId),
          note: form.note?.trim() || null,
        });

        if (form.dateIntervention) {
          await addIntervention(incident.id_incident, {
            description: form.note?.trim() || 'Intervention planifiee',
            date_intervention: form.dateIntervention,
            statut: INTERVENTION_STATUS_KEYS.planned,
          });
        }
      }

      await loadIncident();
      setAlert({
        type: 'success',
        message: form.treatment
          ? 'Votre intervention a ete soumise pour validation admin.'
          : 'L\u2019incident a \u00e9t\u00e9 affect\u00e9 avec succ\u00e8s.',
      });
    } catch (err) {
      setAlert({
        type: 'error',
        message: err.response?.data?.message || 'L\u2019affectation de l\u2019incident a \u00e9chou\u00e9.',
      });
    } finally {
      setAssignmentSubmitting(false);
    }
  };

  const handleValidateIntervention = async (intervention) => {
    if (!incident) return;

    setReviewSubmittingId(intervention.id_intervention);
    setAlert(null);

    const payload = {
      note_resolution: intervention.description || 'Intervention validée par l administration.',
    };
    if (validationBudgetId)     payload.budget_id      = Number(validationBudgetId);
    if (validationBudgetItemId) payload.budget_item_id = Number(validationBudgetItemId);

    try {
      await validateIntervention(incident.id_incident, intervention.id_intervention, payload);
      await loadIncident();
      setValidationBudgetId('');
      setValidationBudgetItemId('');
      setAlert({ type: 'success', message: 'Intervention validée, incident résolu et dépense enregistrée sur le budget.' });
    } catch (err) {
      const errors = err.response?.data?.errors;
      const firstError = errors ? Object.values(errors).flat()[0] : null;
      setAlert({
        type: 'error',
        message: firstError || err.response?.data?.message || 'La validation de l intervention a échoué.',
      });
    } finally {
      setReviewSubmittingId(null);
    }
  };

  const handleRejectIntervention = async (intervention) => {
    if (!incident) return;

    const reason = window.prompt('Motif de correction à envoyer au prestataire :');
    if (!reason?.trim()) return;

    setReviewSubmittingId(intervention.id_intervention);
    setAlert(null);

    try {
      await rejectIntervention(incident.id_incident, intervention.id_intervention, {
        reason: reason.trim(),
      });
      await loadIncident();
      setAlert({ type: 'success', message: 'Intervention rejetée. Le prestataire doit corriger son traitement.' });
    } catch (err) {
      const errors = err.response?.data?.errors;
      const firstError = errors ? Object.values(errors).flat()[0] : null;
      setAlert({
        type: 'error',
        message: firstError || err.response?.data?.message || 'Le rejet de l intervention a échoué.',
      });
    } finally {
      setReviewSubmittingId(null);
    }
  };

  if (loading) {
    return (
      <div className="incidents-page incident-treatment-page">
        <div className="itp-state-card">
          <div className="itp-loading-spinner" />
          <div className="itp-state-title">Chargement de l'incident...</div>
        </div>
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="incidents-page incident-treatment-page">
        <div className="itp-state-card error">
          <div className="itp-state-title">{error || 'Incident introuvable.'}</div>
          <div className="itp-state-actions">
            <Link className="itp-outline-button" to="/incidents">
              Retour aux incidents
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="incidents-page incident-treatment-page">
      <div className="itp-topbar">
        <div>
          <div className="itp-page-title">Traiter l'incident</div>
          <div className="itp-breadcrumbs">
            <Link to="/incidents">Incidents</Link>
            <span>/</span>
            <span className="current">
              {formatIncidentReference(incident.id_incident)} - {getStatusMeta(incident.statut).label}
            </span>
          </div>
        </div>
        <button className="itp-ghost-button" type="button" onClick={() => navigate('/incidents')}>
          Retour
        </button>
      </div>

      {alert && (
        <div className={`itp-alert ${alert.type === 'success' ? 'success' : 'error'}`}>
          {alert.message}
        </div>
      )}

      <div className="itp-layout">
        <div className="itp-main-column">
          <IncidentHeaderCard incident={incident} />

          <section className="itp-card">
            <div className="itp-card-body">
              <div className="itp-section-label">Description</div>
              <div className="itp-description-text">{incident.description || '\u2014'}</div>
            </div>
          </section>

          <StatusWorkflowCard
            incident={incident}
            canEditStatus={permissions.canEditStatus}
            canResolve={permissions.canResolve}
            isReadOnly={permissions.readOnly}
            isPrestataire={user?.role === 'prestataire'}
            loading={statusSubmitting}
            onChangeStatus={handleStatusChange}
          />

          <InterventionAssignmentCard
            incident={incident}
            canAssign={permissions.canAssign}
            canAddIntervention={permissions.canAddIntervention}
            canSubmitTreatment={permissions.canSubmitTreatment}
            isReadOnly={permissions.readOnly}
            prestataires={prestataires}
            prestatairesLoading={prestatairesLoading}
            prestatairesUnavailable={prestatairesUnavailable}
            currentUser={user}
            loading={assignmentSubmitting}
            onSubmit={handleAssign}
          />

          {submittedInterventions.length ? (
            <section className="itp-card">
              <div className="itp-card-header">
                <span className="itp-card-title">Validation de l'intervention</span>
              </div>
              <div className="itp-card-body">
                {submittedInterventions.map((intervention) => (
                  <div className="itp-review-box" key={intervention.id_intervention}>
                    <div className="itp-section-label">
                      Soumise par {intervention.utilisateur?.name || incident.prestataire?.name || 'prestataire'}
                    </div>
                    <div className="itp-description-text">{intervention.description || '—'}</div>
                    {intervention.notes ? (
                      <div className="itp-muted-note" style={{ marginTop: 8 }}>{intervention.notes}</div>
                    ) : null}
                    <div className="itp-grid-two" style={{ marginTop: 12 }}>
                      <div className="itp-static-field has-value">
                        Date : {intervention.date_intervention || '—'}
                      </div>
                      <div className="itp-static-field has-value">
                        Coût : {Number(intervention.cout || 0).toLocaleString('fr-FR')} DH
                      </div>
                    </div>

                    {/* Budget selection for depense creation */}
                    <div style={{ marginTop: 16, padding: '14px 16px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#166534', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Imputation budgétaire
                      </div>
                      <div className="itp-grid-two">
                        <div className="itp-form-group">
                          <label className="itp-field-label">Budget actif</label>
                          {loadingValidationBudgets ? (
                            <div className="itp-muted-note">Chargement des budgets…</div>
                          ) : validationBudgets.length === 0 ? (
                            <div className="itp-muted-note" style={{ color: '#b45309' }}>
                              Aucun budget actif — la dépense sera créée sans imputation budgétaire.
                            </div>
                          ) : (
                            <div className="itp-select-wrap">
                              <select
                                className="itp-select"
                                value={validationBudgetId}
                                onChange={(e) => { setValidationBudgetId(e.target.value); setValidationBudgetItemId(''); }}
                                disabled={reviewSubmittingId === intervention.id_intervention}
                              >
                                <option value="">— Sélectionner un budget</option>
                                {validationBudgets.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.annee || b.year || ''} {b.type || ''} — {b.immeuble?.nom || `Budget #${b.id}`}
                                  </option>
                                ))}
                              </select>
                              <svg className="itp-select-arrow" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
                            </div>
                          )}
                        </div>

                        {validationBudgetId && (
                          <div className="itp-form-group">
                            <label className="itp-field-label">Poste budgétaire (optionnel)</label>
                            {loadingValidationItems ? (
                              <div className="itp-muted-note">Chargement…</div>
                            ) : (
                              <div className="itp-select-wrap">
                                <select
                                  className="itp-select"
                                  value={validationBudgetItemId}
                                  onChange={(e) => setValidationBudgetItemId(e.target.value)}
                                  disabled={reviewSubmittingId === intervention.id_intervention}
                                >
                                  <option value="">— Auto-sélectionné par catégorie</option>
                                  {validationBudgetItems.map((item) => (
                                    <option key={item.id} value={item.id}>
                                      {item.libelle} {item.categorie ? `(${item.categorie})` : ''}
                                    </option>
                                  ))}
                                </select>
                                <svg className="itp-select-arrow" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: '#6b7280', marginTop: 6 }}>
                        La dépense de {Number(intervention.cout || 0).toLocaleString('fr-FR')} DH sera automatiquement créée et imputée au budget sélectionné.
                      </div>
                    </div>

                    <div className="itp-inline-actions end" style={{ marginTop: 14 }}>
                      <button
                        className="itp-outline-button"
                        type="button"
                        disabled={reviewSubmittingId === intervention.id_intervention}
                        onClick={() => handleRejectIntervention(intervention)}
                      >
                        Demander correction
                      </button>
                      <button
                        className="itp-primary-button"
                        type="button"
                        disabled={reviewSubmittingId === intervention.id_intervention}
                        onClick={() => handleValidateIntervention(intervention)}
                      >
                        {reviewSubmittingId === intervention.id_intervention ? 'Validation...' : 'Valider et imputer au budget'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {incident.statut === STATUS_KEYS.resolved ? (
            <section className="itp-card">
              <div className="itp-card-header">
                <span className="itp-card-title">Dépenses liées</span>
              </div>
              <div className="itp-card-body">
                {incident.depenses?.length ? (
                  <div className="itp-action-stack">
                    {incident.depenses.map((depense) => (
                      <div className="itp-muted-note" key={depense.id_depense} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>{depense.libelle || 'Dépense'}</span>
                        <strong style={{ color: '#7c3aed' }}>
                          {Number(depense.montant || 0).toLocaleString('fr-FR')} DH
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="itp-muted-note">
                    Aucune dépense enregistrée. Les dépenses sont créées automatiquement lors de la validation des interventions.
                  </div>
                )}
              </div>
            </section>
          ) : null}

          <IncidentTimeline entries={timelineEntries} />
        </div>

        <IncidentSummaryAside
          incident={incident}
          entries={timelineEntries}
          canResolve={permissions.canResolve}
          resolveLoading={statusSubmitting}
          onResolve={handleStatusChange}
        />
      </div>

    </div>
  );
}

async function fetchAllUsers() {
  const first = await getUsers(1);
  const payload = first.data?.data;
  const items = payload?.data ?? [];
  const lastPage = payload?.last_page ?? 1;

  if (lastPage <= 1) return items;

  const rest = await Promise.all(
    Array.from({ length: lastPage - 1 }, (_, index) => getUsers(index + 2))
  );

  return items.concat(rest.flatMap((response) => response.data?.data?.data ?? []));
}
