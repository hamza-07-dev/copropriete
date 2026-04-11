export function normalizeResidents(residents = []) {
  return [...residents]
    .map((resident) => ({
      rowId: `resident-${resident.id}`,
      id: resident.id,
      type: resident.role,
      typeLabel: resident.role === 'locataire' ? 'Locataire' : 'Proprietaire',
      nomComplet: resident.name || resident.email || 'Resident',
      email: resident.email || '-',
      telephone: resident.telephone || '-',
      lotLabel: resident.lot_label || '-',
      lotId: resident.lot_id || null,
      immeubleLabel: resident.immeuble_label || '-',
      immeubleId: resident.immeuble_id || null,
      status: resident.status || 'pending',
      createdAt: resident.created_at,
      dateEntree: resident.date_entree || '',
      raw: resident,
    }))
    .sort((a, b) => a.nomComplet.localeCompare(b.nomComplet, 'fr'));
}

export function filterResidents(residents, filters) {
  const query = filters.search.trim().toLowerCase();

  return residents.filter((resident) => {
    const haystack = [
      resident.nomComplet,
      resident.email,
      resident.telephone,
      resident.lotLabel,
      resident.immeubleLabel,
    ]
      .join(' ')
      .toLowerCase();

    if (query && !haystack.includes(query)) return false;
    if (filters.type !== 'all' && resident.type !== filters.type) return false;
    if (filters.immeuble !== 'all' && String(resident.immeubleId) !== String(filters.immeuble)) return false;
    if (filters.status !== 'all' && resident.status !== filters.status) return false;

    return true;
  });
}

export function buildStats(residents) {
  return {
    total: residents.length,
    proprietaires: residents.filter((resident) => resident.type === 'proprietaire').length,
    locataires: residents.filter((resident) => resident.type === 'locataire').length,
    pending: residents.filter((resident) => resident.status === 'pending').length,
  };
}

export function initials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?';
}

export function avatarTone(index) {
  const palette = [
    { background: '#E6F1FB', color: '#185FA5' },
    { background: '#EAF3DE', color: '#3B6D11' },
    { background: '#FAEEDA', color: '#854F0B' },
    { background: '#EEEDFE', color: '#534AB7' },
    { background: '#FCEBEB', color: '#A32D2D' },
  ];

  return palette[index % palette.length];
}

export function formatSince(value) {
  if (!value) return 'Compte existant';

  return `Depuis ${new Date(value).toLocaleDateString('fr-FR', {
    month: 'short',
    year: 'numeric',
  })}`;
}

export function statusMeta(status) {
  const map = {
    active: { label: 'Affecte', className: 's-act', dotClass: 'sd-g' },
    pending: { label: 'En attente', className: 's-pend', dotClass: 'sd-a' },
    inactive: { label: 'Non affecte', className: 's-ina', dotClass: 'sd-gr' },
  };

  return map[status] || map.pending;
}

export function buildAssignmentPayload(form) {
  return {
    id_lot: Number(form.lotId),
    date_entree: form.type === 'locataire' ? (form.dateEntree || null) : null,
  };
}
