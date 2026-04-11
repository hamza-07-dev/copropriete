export default function DocumentsTable({
  documents,
  loading,
  deletingId,
  downloadingId,
  startIndex,
  canDelete,
  currentUser,
  isComptable,
  onDelete,
  onDownload,
  onPreview,
}) {
  return (
    <table>
      <thead>
        <tr>
          <th className="c0">#</th>
          <th className="c1">Titre du document</th>
          <th className="c2">Type</th>
          <th className="c3">Taille</th>
          <th className="c4">Ajouté par</th>
          <th className="c5">Date</th>
          <th className="c6">Actions</th>
        </tr>
      </thead>
      <tbody>
        {loading ? (
          Array.from({ length: 7 }).map((_, index) => (
            <tr key={index}>
              <td className="documents-skeleton-cell"><span className="documents-skeleton documents-skeleton--tiny" /></td>
              <td className="documents-skeleton-cell"><span className="documents-skeleton documents-skeleton--line" /></td>
              <td className="documents-skeleton-cell"><span className="documents-skeleton documents-skeleton--badge" /></td>
              <td className="documents-skeleton-cell"><span className="documents-skeleton documents-skeleton--tiny" /></td>
              <td className="documents-skeleton-cell"><span className="documents-skeleton documents-skeleton--line" /></td>
              <td className="documents-skeleton-cell"><span className="documents-skeleton documents-skeleton--tiny" /></td>
              <td className="documents-skeleton-cell"><span className="documents-skeleton documents-skeleton--tiny" /></td>
            </tr>
          ))
        ) : documents.length === 0 ? (
          <tr>
            <td colSpan={7} className="documents-empty">Aucun document</td>
          </tr>
        ) : (
          documents.map((document, index) => {
            const type = resolveType(document.type);
            const uploader = document.uploaded_by || fallbackUploaderLabel(document, currentUser, isComptable);
            return (
              <tr key={document.id_document}>
                <td className="documents-index">{String(startIndex + index + 1).padStart(2, '0')}</td>
                <td>
                  <div className="doc-cell">
                    <div className={`doc-icon ${type.iconClass}`}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">{type.icon}</svg>
                    </div>
                    <div>
                      <div className="doc-name">
                        {document.titre}
                        {isRecent(document.date_upload || document.created_at) ? <span className="new-badge">Nouveau</span> : null}
                      </div>
                      <div className="doc-size">{`${type.fileLabel} · ${formatFileSize(document.file_size)}`}</div>
                    </div>
                  </div>
                </td>
                <td><span className={`type-badge ${type.badgeClass}`}>{type.label}</span></td>
                <td className="documents-size">{formatFileSize(document.file_size)}</td>
                <td>
                  <div className="user-cell">
                    <div className="u-av" style={{ background: '#E6F1FB', color: '#185FA5' }}>{initials(uploader)}</div>
                    <span className="documents-uploader">{uploader}</span>
                  </div>
                </td>
                <td className="date-cell">{formatDate(document.date_upload || document.created_at)}</td>
                <td>
                  <div className="acts">
                    <button className="ab dl" type="button" onClick={() => onDownload(document)} disabled={downloadingId === document.id_document} aria-label="Télécharger">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                    </button>
                    <button className="ab" type="button" onClick={() => onPreview(document)} aria-label="Aperçu rapide">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                    </button>
                    {canDelete ? (
                      <button className="ab del" type="button" onClick={() => onDelete(document.id_document)} disabled={deletingId === document.id_document} aria-label="Supprimer">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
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
  );
}

function resolveType(rawType) {
  const type = String(rawType || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (type.includes('regl')) return { label: 'Règlement', badgeClass: 't-reg', iconClass: 'di-re', fileLabel: 'PDF', icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></> };
  if (type.includes('pv')) return { label: 'PV Assemblée', badgeClass: 't-pv', iconClass: 'di-bl', fileLabel: 'PDF', icon: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></> };
  if (type.includes('assemblee') || type === 'ag') return { label: 'AG', badgeClass: 't-ag', iconClass: 'di-bl', fileLabel: 'PDF', icon: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></> };
  if (type.includes('fin') || type.includes('facture') || type.includes('paiement')) return { label: 'Financier', badgeClass: 't-fin', iconClass: 'di-gr', fileLabel: 'PDF', icon: <><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" /></> };
  if (type.includes('maint')) return { label: 'Maintenance', badgeClass: 't-mnt', iconClass: 'di-am', fileLabel: 'PDF', icon: <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></> };
  if (type.includes('assur')) return { label: 'Assurance', badgeClass: 't-ass', iconClass: 'di-pu', fileLabel: 'PDF', icon: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></> };
  return { label: rawType || 'Autre', badgeClass: 't-ass', iconClass: 'di-gy', fileLabel: 'PDF', icon: <><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" /></> };
}

function fallbackUploaderLabel(document, currentUser, isComptable) {
  if (document.uploaded_by) return document.uploaded_by;
  if (isComptable) return 'Service comptable';
  return document.immeuble?.nom ? `Gestion ${document.immeuble.nom}` : currentUser?.name || 'Système';
}

function initials(value) {
  return String(value || 'SY')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatFileSize(bytes) {
  if (!bytes) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${bytes} o`;
}

function isRecent(value) {
  if (!value) return false;
  const date = new Date(value);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  return diff >= 0 && diff <= 1000 * 60 * 60 * 24 * 30;
}
