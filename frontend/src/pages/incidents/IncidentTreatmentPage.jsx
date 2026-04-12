import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  addIntervention,
  affecterIncident,
  getIncident,
  resoudreIncident,
  updateIncident,
} from '../../services/incidentService';
import { createDepense } from '../../services/depenseService';
import { getUsers } from '../../services/userService';
import DepenseModal from '../depenses/DepenseModal';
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
  resolved: 'r\u00e9solu',
};

const INTERVENTION_STATUS_KEYS = {
  planned: 'planifi\u00e9e',
};

export default function IncidentTreatmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdminOrSyndic, isComptable } = useAuth();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alert, setAlert] = useState(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [assignmentSubmitting, setAssignmentSubmitting] = useState(false);
  const [prestataires, setPrestataires] = useState([]);
  const [prestatairesLoading, setPrestatairesLoading] = useState(false);
  const [prestatairesUnavailable, setPrestatairesUnavailable] = useState(false);
  const [depenseModalOpen, setDepenseModalOpen] = useState(false);
  const [depenseSubmitting, setDepenseSubmitting] = useState(false);
  const [depenseError, setDepenseError] = useState('');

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
    if (isComptable) return;
    loadIncident();
  }, [isComptable, loadIncident]);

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

  const permissions = useMemo(() => {
    const incidentAssignedToUser = Number(incident?.prestataire_id) === Number(user?.id);
    const readOnlyResident = user?.role === 'locataire' || user?.role === 'proprietaire';

    return {
      canEditStatus:
        !!incident &&
        (isAdminOrSyndic ||
          (user?.role === 'prestataire' &&
            incidentAssignedToUser &&
            incident.statut === STATUS_KEYS.inProgress)),
      canAssign:
        !!incident &&
        isAdminOrSyndic &&
        incident.statut !== STATUS_KEYS.resolved,
      canResolve:
        !!incident &&
        incident.statut !== STATUS_KEYS.resolved &&
        (isAdminOrSyndic ||
          (user?.role === 'prestataire' &&
            incidentAssignedToUser &&
            incident.statut === STATUS_KEYS.inProgress)),
      canAddIntervention:
        !!incident &&
        incident.statut !== STATUS_KEYS.resolved &&
        (isAdminOrSyndic || (user?.role === 'prestataire' && incidentAssignedToUser)),
      readOnly: readOnlyResident,
      canCreateLinkedDepense:
        !!incident &&
        incident.statut === STATUS_KEYS.resolved &&
        isAdminOrSyndic,
    };
  }, [incident, isAdminOrSyndic, user]);

  const timelineEntries = useMemo(() => buildTimelineEntries(incident), [incident]);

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

      await loadIncident();
      setAlert({ type: 'success', message: 'L\u2019incident a \u00e9t\u00e9 affect\u00e9 avec succ\u00e8s.' });
    } catch (err) {
      setAlert({
        type: 'error',
        message: err.response?.data?.message || 'L\u2019affectation de l\u2019incident a \u00e9chou\u00e9.',
      });
    } finally {
      setAssignmentSubmitting(false);
    }
  };

  const linkedDepenseInitialValues = useMemo(() => {
    if (!incident) return {};

    return {
      libelle: `Depense - ${incident.titre || formatIncidentReference(incident.id_incident)}`,
      description: incident.note_resolution || incident.description || '',
      categorie: incident.categorie || 'reparation',
      date_expense: new Date().toISOString().slice(0, 10),
      id_immeuble: incident.lot?.immeuble?.id_immeuble || '',
      immeuble_nom: incident.lot?.immeuble?.nom || '',
      incident_id: incident.id_incident,
      prestataire_id: incident.prestataire_id || '',
      prestataire_nom: incident.prestataire?.name || '',
    };
  }, [incident]);

  const handleCreateLinkedDepense = async (payload) => {
    console.log('Submitting linked depense from incident...', payload);
    setDepenseSubmitting(true);
    setDepenseError('');

    try {
      const response = await createDepense(payload);
      console.log('SUCCESS linked depense create', response.data);
      setDepenseModalOpen(false);
      await loadIncident();
      setAlert({ type: 'success', message: 'La depense liee a ete creee.' });
    } catch (err) {
      console.error('ERROR linked depense submit', err.response?.data || err);
      const errors = err.response?.data?.errors;
      const firstError = errors ? Object.values(errors).flat()[0] : null;
      setDepenseError(firstError || err.response?.data?.message || 'Impossible de creer la depense liee.');
    } finally {
      setDepenseSubmitting(false);
    }
  };

  if (isComptable) {
    return <Navigate to="/dashboard" replace />;
  }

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
            isReadOnly={permissions.readOnly}
            prestataires={prestataires}
            prestatairesLoading={prestatairesLoading}
            prestatairesUnavailable={prestatairesUnavailable}
            currentUser={user}
            loading={assignmentSubmitting}
            onSubmit={handleAssign}
          />

          {incident.statut === STATUS_KEYS.resolved ? (
            <section className="itp-card">
              <div className="itp-card-header">
                <span className="itp-card-title">Depense liee</span>
              </div>
              <div className="itp-card-body">
                {incident.depenses?.length ? (
                  <div className="itp-action-stack">
                    {incident.depenses.map((depense) => (
                      <div className="itp-muted-note" key={depense.id_depense}>
                        {depense.libelle} - {Number(depense.montant || 0).toLocaleString('fr-FR')} DH
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="itp-muted-note">Aucune depense n est encore liee a cet incident.</div>
                )}

                {permissions.canCreateLinkedDepense ? (
                  <div className="itp-inline-actions" style={{ marginTop: 14 }}>
                    <button className="itp-primary-button" type="button" onClick={() => setDepenseModalOpen(true)}>
                      Creer une depense liee
                    </button>
                  </div>
                ) : null}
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

      <DepenseModal
        open={depenseModalOpen}
        initialValues={linkedDepenseInitialValues}
        immeubles={incident?.lot?.immeuble ? [incident.lot.immeuble] : []}
        prestataires={incident?.prestataire ? [incident.prestataire] : prestataires}
        loading={depenseSubmitting}
        error={depenseError}
        onClose={() => {
          if (depenseSubmitting) return;
          setDepenseModalOpen(false);
          setDepenseError('');
        }}
        onSubmit={handleCreateLinkedDepense}
      />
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
