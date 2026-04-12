const STATUS_KEYS = {
  reported: 'signal\u00e9',
  inProgress: 'en_cours',
  waitingAdminValidation: 'en_attente_validation_admin',
  correctionRequested: 'correction_demandee',
  resolved: 'r\u00e9solu',
};

const INTERVENTION_STATUS_KEYS = {
  planned: 'planifi\u00e9e',
};

export function buildIncidentUpdatePayload(incident, statut) {
  return {
    titre: incident.titre || '',
    description: incident.description || '',
    categorie: incident.categorie || '',
    priorite: incident.priorite || null,
    date_signalement: incident.date_signalement || incident.created_at,
    statut,
    id_lot: incident.id_lot || incident.lot?.id_lot,
  };
}

export function buildTimelineEntries(incident) {
  if (!incident) return [];

  const entries = [];

  entries.push({
    id: `incident-created-${incident.id_incident}`,
    type: 'reported',
    title: 'Incident declare',
    actor: formatResidentLabel(incident),
    date: incident.date_signalement || incident.created_at,
    note: incident.description || 'Signalement initial enregistre pour cet incident.',
    badge: null,
  });

  if (incident.prestataire || incident.note) {
    entries.push({
      id: `incident-assigned-${incident.id_incident}`,
      type: 'assignment',
      title: incident.prestataire ? 'Prestataire assigne' : 'Note interne ajoutee',
      actor: incident.prestataire?.name || 'Syndic / administration',
      date: incident.updated_at || incident.created_at,
      note:
        incident.note ||
        (incident.prestataire
          ? `${incident.prestataire.name} a ete affecte a cet incident.`
          : 'Mise a jour de traitement enregistree.'),
      badge: incident.prestataire ? 'Prestataire assigne' : null,
    });
  }

  (incident.interventions || []).forEach((intervention) => {
    entries.push({
      id: `intervention-${intervention.id_intervention || intervention.id}`,
      type: 'intervention',
      title: getInterventionTitle(intervention),
      actor: intervention.utilisateur?.name || incident.prestataire?.name || 'Intervention',
      date: intervention.date_intervention || intervention.created_at,
      note: [intervention.description, intervention.notes].filter(Boolean).join('\n') || 'Intervention enregistree.',
      badge: getInterventionStatusMeta(intervention.statut).label,
    });
  });

  if (incident.note_resolution) {
    entries.push({
      id: `incident-resolved-${incident.id_incident}`,
      type: 'resolved',
      title: 'Incident resolu',
      actor: incident.prestataire?.name || 'Administration',
      date: incident.updated_at,
      note: incident.note_resolution,
      badge: 'Resolue',
    });
  }

  return entries.sort((a, b) => {
    const first = new Date(a.date || 0).getTime();
    const second = new Date(b.date || 0).getTime();
    return second - first;
  });
}

function getInterventionTitle(intervention) {
  const meta = getInterventionStatusMeta(intervention.statut);
  if (meta.key === INTERVENTION_STATUS_KEYS.planned) return 'Intervention planifiee';
  if (meta.key === 'en_cours') return 'Intervention en cours';
  if (meta.key === 'termin\u00e9e') return 'Intervention terminee';
  return 'Intervention ajoutee';
}

export function getStatusMeta(status) {
  const map = {
    [STATUS_KEYS.reported]: {
      key: STATUS_KEYS.reported,
      label: 'Signale',
      badgeClass: 's-sig',
      dotClass: 'sd-a',
      summaryClass: 'b-sig',
    },
    [STATUS_KEYS.inProgress]: {
      key: STATUS_KEYS.inProgress,
      label: 'En cours',
      badgeClass: 's-enc',
      dotClass: 'sd-b',
      summaryClass: 'b-enc',
    },
    [STATUS_KEYS.resolved]: {
      key: STATUS_KEYS.resolved,
      label: 'Resolu',
      badgeClass: 's-res',
      dotClass: 'sd-g',
      summaryClass: 'b-res',
    },
    [STATUS_KEYS.waitingAdminValidation]: {
      key: STATUS_KEYS.waitingAdminValidation,
      label: 'Validation admin',
      badgeClass: 's-enc',
      dotClass: 'sd-b',
      summaryClass: 'b-enc',
    },
    [STATUS_KEYS.correctionRequested]: {
      key: STATUS_KEYS.correctionRequested,
      label: 'Correction demandee',
      badgeClass: 's-sig',
      dotClass: 'sd-a',
      summaryClass: 'b-sig',
    },
  };

  return map[status] || map[STATUS_KEYS.reported];
}

export function getPriorityMeta(priority) {
  const map = {
    urgente: { label: 'Urgente', badgeClass: 'p-urg', dotClass: 'pd-r' },
    haute: { label: 'Haute', badgeClass: 'p-hau', dotClass: 'pd-a' },
    normale: { label: 'Normale', badgeClass: 'p-nor', dotClass: 'pd-b' },
    basse: { label: 'Basse', badgeClass: 'p-bas', dotClass: 'pd-g' },
  };

  return map[priority] || null;
}

export function getCategoryMeta(category) {
  const map = {
    Plomberie: { badgeClass: 'c-plo', label: 'Plomberie' },
    '\u00c9lectricit\u00e9': { badgeClass: 'c-ele', label: '\u00c9lectricit\u00e9' },
    'S\u00e9curit\u00e9': { badgeClass: 'c-sec', label: 'S\u00e9curit\u00e9' },
    Nettoyage: { badgeClass: 'c-net', label: 'Nettoyage' },
    Structure: { badgeClass: 'c-str', label: 'Structure' },
    Ascenseur: { badgeClass: 'c-ele', label: 'Ascenseur' },
  };

  return map[category] || { badgeClass: 'c-div', label: category || 'Non classe' };
}

export function getInterventionStatusMeta(status) {
  const map = {
    [INTERVENTION_STATUS_KEYS.planned]: { key: INTERVENTION_STATUS_KEYS.planned, label: 'Planifiee' },
    en_cours: { key: 'en_cours', label: 'En cours' },
    'termin\u00e9e': { key: 'termin\u00e9e', label: 'Terminee' },
    brouillon: { key: 'brouillon', label: 'Brouillon' },
    soumise: { key: 'soumise', label: 'Soumise' },
    'valid\u00e9e': { key: 'valid\u00e9e', label: 'Validee' },
    rejetee: { key: 'rejetee', label: 'Rejetee' },
  };

  return map[status] || { key: status, label: status || 'Intervention' };
}

export function formatIncidentReference(idIncident) {
  return `INC-${String(idIncident).padStart(4, '0')}`;
}

export function formatDateTime(value) {
  if (!value) return '\u2014';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';

  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateOnly(value) {
  if (!value) return '\u2014';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';

  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatElapsedDays(value) {
  if (!value) return '\u2014';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';

  const diff = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  return `${diff} jour${diff > 1 ? 's' : ''}`;
}

export function formatResidentLabel(incident) {
  return incident?.utilisateur?.name || 'Resident';
}

export function formatLotLabel(incident) {
  const lotNumber = incident?.lot?.numero_lot;
  if (!lotNumber) return '\u2014';

  const lotType = incident?.lot?.type ? ` - ${incident.lot.type}` : '';
  return `Lot ${lotNumber}${lotType}`;
}

export function formatImmeubleLabel(incident) {
  return incident?.lot?.immeuble?.nom || '\u2014';
}
