import { Link } from 'react-router-dom';

export default function RecentDocuments({
  documents,
  loading,
  title = 'Documents récents',
  emptyText = 'Aucun document récent.',
  viewAllTo = '/documents',
}) {
  return (
    <section className="dashboard-panel">
      <header className="dashboard-panel__header">
        <div>
          <h2 className="dashboard-panel__title">{title}</h2>
          <p className="dashboard-panel__subtitle">Retrouvez rapidement les derniers fichiers publiés.</p>
        </div>
        <Link className="dashboard-panel__link" to={viewAllTo}>
          Voir tout
        </Link>
      </header>

      {loading ? (
        <div className="dashboard-list">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="dashboard-list__item dashboard-list__item--static dashboard-list__item--document">
              <span className="dashboard-skeleton dashboard-skeleton--icon" />
              <div className="dashboard-list__document-copy">
                <span className="dashboard-skeleton dashboard-skeleton--line" />
                <span className="dashboard-skeleton dashboard-skeleton--line dashboard-skeleton--line-short" />
              </div>
            </div>
          ))}
        </div>
      ) : documents.length === 0 ? (
        <EmptyState text={emptyText} />
      ) : (
        <div className="dashboard-list">
          {documents.map((document, index) => (
            <Link
              key={document.id_document ?? `${document.titre ?? 'document'}-${index}`}
              className="dashboard-list__item dashboard-list__item--document"
              to={viewAllTo}
            >
              <span className="dashboard-list__document-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                  <path d="M14 2v6h6" />
                  <path d="M8 13h8" />
                  <path d="M8 17h6" />
                </svg>
              </span>

              <div className="dashboard-list__document-copy">
                <strong className="dashboard-list__document-title">
                  {document.titre ?? document.nom ?? 'Document'}
                </strong>
                <div className="dashboard-list__meta">
                  {document.immeuble?.nom ? <span>{document.immeuble.nom}</span> : null}
                  {document.type ?? document.type_document ? (
                    <span>{document.type ?? document.type_document}</span>
                  ) : null}
                  <span>{formatDate(document.date_document ?? document.date_upload ?? document.created_at)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function EmptyState({ text }) {
  return (
    <div className="dashboard-empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6" />
        <path d="M9 13h6" />
      </svg>
      <p>{text}</p>
    </div>
  );
}

function formatDate(value) {
  if (!value) return 'Date indisponible';

  return new Date(value).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
