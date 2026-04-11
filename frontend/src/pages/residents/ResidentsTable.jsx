import { avatarTone, formatSince, initials, statusMeta } from './residentHelpers';

export default function ResidentsTable({
  canEdit,
  canUnlink,
  loading,
  residents,
  onUnlink,
  onEdit,
}) {
  return (
    <div className="rp-tcard">
      <table>
        <thead>
          <tr>
            <th className="c0">#</th>
            <th className="c1">Resident</th>
            <th className="c2">Email</th>
            <th className="c3">Telephone</th>
            <th className="c4">Lot</th>
            <th className="c5">Type</th>
            <th className="c6">Statut</th>
            <th className="c7">Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 8 }).map((_, index) => (
              <tr key={index}>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-sm" /></td>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-lg" /></td>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-md" /></td>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-sm" /></td>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-xs" /></td>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-xs" /></td>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-xs" /></td>
                <td className="rp-skeleton-cell"><div className="rp-sk rp-sk-sm" /></td>
              </tr>
            ))
          ) : residents.length ? (
            residents.map((resident, index) => {
              const tone = avatarTone(index);
              const status = statusMeta(resident.status);

              return (
                <tr key={resident.rowId}>
                  <td className="rp-muted-index">{String(index + 1).padStart(2, '0')}</td>
                  <td>
                    <div className="rp-res-cell">
                      <div className="rp-av" style={{ background: tone.background, color: tone.color }}>
                        {initials(resident.nomComplet)}
                      </div>
                      <div>
                        <div className="rp-res-name">{resident.nomComplet}</div>
                        <div className="rp-res-since">{formatSince(resident.createdAt)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="rp-email-cell">{resident.email}</td>
                  <td className="rp-phone-cell">{resident.telephone}</td>
                  <td>
                    <span className="rp-lot-pill">{resident.lotLabel}</span>
                  </td>
                  <td>
                    <span className={`rp-type-badge ${resident.type === 'locataire' ? 't-loc' : 't-prop'}`}>
                      {resident.typeLabel}
                    </span>
                  </td>
                  <td>
                    <span className={`rp-stat-badge ${status.className}`}>
                      <div className={`rp-s-dot ${status.dotClass}`} />
                      {status.label}
                    </span>
                  </td>
                  <td>
                    <div className="rp-acts">
                      {canEdit ? (
                        <button className="rp-ab view" type="button" onClick={() => onEdit(resident)}>
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                      ) : null}
                      {canUnlink && resident.status === 'active' ? (
                        <button className="rp-ab del" type="button" onClick={() => onUnlink(resident)}>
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
          ) : (
            <tr>
              <td colSpan={8} className="rp-empty-row">Aucun resident</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
