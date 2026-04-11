function getTypeClass(type) {
  const normalized = String(type || '').toLowerCase();
  if (normalized.includes('commerce')) return 't-com';
  if (normalized.includes('parking')) return 't-prk';
  if (normalized.includes('cave') || normalized.includes('stock')) return 't-sto';
  return 't-apt';
}

function getStatusData(lot) {
  const activeTenant = (lot.locataires || []).find((locataire) => !locataire.pivot?.date_sortie);
  const occupied = Boolean(lot.proprietaire || activeTenant);
  return occupied
    ? { label: 'Occupé', className: 's-occ', key: 'occupe' }
    : { label: 'Libre', className: 's-lib', key: 'libre' };
}

function getOccupantData(lot) {
  if (lot.proprietaire) {
    return { name: lot.proprietaire.name, initials: getInitials(lot.proprietaire.name), tone: 'blue', type: 'propriétaire' };
  }

  const activeTenant = (lot.locataires || []).find((locataire) => !locataire.pivot?.date_sortie);
  if (activeTenant) {
    const fullName = `${activeTenant.prenom || ''} ${activeTenant.nom || ''}`.trim();
    return { name: fullName || activeTenant.email, initials: getInitials(fullName || activeTenant.email), tone: 'green', type: 'locataire' };
  }

  return { name: 'Non attribué', initials: '—', tone: 'gray', type: '' };
}

function getInitials(value) {
  return String(value || '')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '—';
}

export default function LotTable({
  lots,
  meta,
  loading,
  canEdit,
  canDelete,
  canAssign,
  deletingId,
  onEdit,
  onDelete,
  onAssign,
  onPageChange,
}) {
  const pages = buildPages(meta);

  return (
    <div className="tcard">
      <table>
        <thead>
          <tr>
            <th className="c0">#</th>
            <th className="c1">N° lot</th>
            <th className="c2">Immeuble</th>
            <th className="c3">Type</th>
            <th className="c4">Surface</th>
            <th className="c5">Occupant</th>
            <th className="c6">Statut</th>
            <th className="c7">Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 6 }).map((_, index) => (
              <tr key={index}>
                <td className="row-index">0{index + 1}</td>
                <td><div className="lot-num sk-lot-num" /></td>
                <td><div className="sk-line sk-line--wide" /></td>
                <td><div className="sk-pill" /></td>
                <td><div className="sk-line sk-line--tinytext" /></td>
                <td><div className="owner-cell"><div className="ow-av sk-avatar" /><div className="sk-line sk-line--medium" /></div></td>
                <td><div className="sk-pill" /></td>
                <td><div className="acts"><div className="ab skeleton-btn" /><div className="ab skeleton-btn" /><div className="ab skeleton-btn" /></div></td>
              </tr>
            ))
          ) : lots.length === 0 ? (
            <tr>
              <td colSpan={8} className="lot-empty">Aucun lot trouvé</td>
            </tr>
          ) : (
            lots.map((lot, index) => {
              const occupant = getOccupantData(lot);
              const status = getStatusData(lot);

              return (
                <tr key={lot.id_lot}>
                  <td className="row-index">{String((meta?.from ?? 1) - 1 + index + 1).padStart(2, '0')}</td>
                  <td><div className="lot-num">{lot.numero_lot}</div></td>
                  <td>
                    <div className="imm-cell">
                      <div className={`imm-dot ${status.key === 'libre' ? 'is-free' : ''}`} />
                      <span className="imm-name">{lot.immeuble?.nom || '—'}</span>
                    </div>
                  </td>
                  <td><span className={`type-badge ${getTypeClass(lot.type)}`}>{lot.type || 'Autre'}</span></td>
                  <td className="surface-cell">{lot.surface ? `${lot.surface} m²` : '—'}</td>
                  <td>
                    <div className="owner-cell">
                      <div className={`ow-av ow-${occupant.tone}`}>{occupant.initials}</div>
                      <div className="ow-copy">
                        <div className="ow-name">{occupant.name}</div>
                        {occupant.type ? <div className="ow-type">{occupant.type}</div> : null}
                      </div>
                    </div>
                  </td>
                  <td><span className={`status-badge ${status.className}`}>{status.label}</span></td>
                  <td>
                    <div className="acts">
                      {canAssign ? (
                        <button
                          className="ab"
                          type="button"
                          onClick={() => onAssign(lot)}
                          aria-label="Affecter"
                          disabled={status.key !== 'libre'}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M19 8v6" />
                            <path d="M22 11h-6" />
                          </svg>
                        </button>
                      ) : null}
                      {canEdit ? (
                        <button className="ab" type="button" onClick={() => onEdit(lot)} aria-label="Modifier">
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button className="ab del" type="button" onClick={() => onDelete(lot)} disabled={deletingId === lot.id_lot} aria-label="Supprimer">
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          </svg>
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {meta ? (
        <div className="pg-row">
          <div className="pg-info">{`Affichage ${meta.from ?? 0}–${meta.to ?? 0} sur ${meta.total ?? 0} lots`}</div>
          <div className="pg-btns">
            <button className="pb" type="button" disabled={meta.current_page <= 1} onClick={() => onPageChange(meta.current_page - 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            {pages.map((page) => (
              <button
                key={page}
                className={`pb ${page === meta.current_page ? 'on' : ''}`}
                type="button"
                onClick={() => onPageChange(page)}
              >
                {page}
              </button>
            ))}
            <button className="pb" type="button" disabled={meta.current_page >= meta.last_page} onClick={() => onPageChange(meta.current_page + 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function buildPages(meta) {
  if (!meta?.last_page) return [];
  const pages = new Set([1, meta.current_page - 1, meta.current_page, meta.current_page + 1, meta.last_page]);
  return Array.from(pages).filter((page) => page >= 1 && page <= meta.last_page).sort((a, b) => a - b);
}
