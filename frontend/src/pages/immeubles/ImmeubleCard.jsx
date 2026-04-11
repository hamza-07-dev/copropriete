function BuildingIcon({ tone = 'default' }) {
  const className = tone === 'travaux' ? 'bi travaux' : tone === 'inactif' ? 'bi inactif' : 'bi';

  return (
    <div className={className}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    </div>
  );
}

export default function ImmeubleCard({
  immeuble,
  index,
  canEdit,
  canDelete,
  onView,
  onEdit,
  onDelete,
  deleting,
}) {
  const status = getStatus(immeuble);
  const syndicName = immeuble.syndic?.name || 'Aucun syndic';
  const equipements = immeuble.equipements_communs?.trim() || 'Aucun équipement renseigné';

  return (
    <tr>
      <td className="row-index">{String(index + 1).padStart(2, '0')}</td>

      <td>
        <div className="bc">
          <BuildingIcon tone={status.key} />
          <div>
            <div className="bn">{immeuble.nom}</div>
            <div className="br">{`IMM-${String(immeuble.id_immeuble).padStart(3, '0')} • ${syndicName}`}</div>
          </div>
        </div>
      </td>

      <td className="addr-cell">
        <div className="addr-main">{immeuble.adresse}</div>
        <div className="addr-sub">{equipements}</div>
      </td>

      <td className="floors-cell">{immeuble.nombre_etages ?? '—'}</td>

      <td>
        <span className={`badge ${status.badgeClass}`}>{status.label}</span>
      </td>

      <td>
        <div className="acts">
          <button className="ab" type="button" onClick={() => onView(immeuble)} aria-label="Voir">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>

          {canEdit ? (
            <button className="ab" type="button" onClick={() => onEdit(immeuble)} aria-label="Modifier">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
          ) : null}

          {canDelete ? (
            <button
              className="ab del"
              type="button"
              onClick={() => onDelete(immeuble)}
              aria-label="Supprimer"
              disabled={deleting}
            >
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
}

export function getStatus(immeuble) {
  const text = `${immeuble.equipements_communs || ''} ${immeuble.nom || ''}`.toLowerCase();

  if (/(travaux|renov|maintenance|chantier)/.test(text)) {
    return { key: 'travaux', label: 'Travaux', badgeClass: 'b-wrk' };
  }

  if (!immeuble.syndic?.name) {
    return { key: 'inactif', label: 'Inactif', badgeClass: 'b-ina' };
  }

  return { key: 'actif', label: 'Actif', badgeClass: 'b-act' };
}
