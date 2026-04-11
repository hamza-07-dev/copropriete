import { Link } from 'react-router-dom';

export default function ResidentDashboard({ role, annonces, paiements, loading }) {
  const paymentsTitle = role === 'prestataire' ? 'Activité récente' : 'Mes paiements';
  const paymentsEmpty =
    role === 'prestataire' ? 'Aucune activité complémentaire récente.' : 'Aucun paiement récent.';

  return (
    <section className="dashboard-panels">
      <section className="dashboard-panel">
        <header className="dashboard-panel__header">
          <div>
            <h2 className="dashboard-panel__title">Annonces récentes</h2>
            <p className="dashboard-panel__subtitle">Les dernières communications liées à votre résidence.</p>
          </div>
          <Link className="dashboard-panel__link" to="/annonces">
            Voir tout
          </Link>
        </header>

        {loading ? (
          <SkeletonList />
        ) : annonces.length === 0 ? (
          <EmptyState text="Aucune annonce récente." />
        ) : (
          <div className="dashboard-list">
            {annonces.map((annonce, index) => (
              <Link
                key={annonce.id_annonce ?? `${annonce.titre ?? 'annonce'}-${index}`}
                className="dashboard-list__item"
                to="/annonces"
              >
                <div className="dashboard-list__chips">
                  {annonce.immeuble?.nom ? <span className="dashboard-list__chip">{annonce.immeuble.nom}</span> : null}
                </div>
                <p className="dashboard-list__description">{annonce.titre ?? annonce.contenu ?? 'Annonce'}</p>
                <div className="dashboard-list__meta">
                  <span>{formatDate(annonce.created_at)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="dashboard-panel">
        <header className="dashboard-panel__header">
          <div>
            <h2 className="dashboard-panel__title">{paymentsTitle}</h2>
            <p className="dashboard-panel__subtitle">Vos dernières écritures et échéances visibles.</p>
          </div>
          <Link className="dashboard-panel__link" to="/paiements">
            Voir tout
          </Link>
        </header>

        {loading ? (
          <SkeletonList documentMode />
        ) : paiements.length === 0 ? (
          <EmptyState text={paymentsEmpty} />
        ) : (
          <div className="dashboard-list">
            {paiements.map((paiement, index) => (
              <Link
                key={paiement.id_paiement ?? `${paiement.reference ?? 'paiement'}-${index}`}
                className="dashboard-list__item dashboard-list__item--document"
                to="/paiements"
              >
                <span className="dashboard-list__document-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <path d="M2 10h20" />
                    <path d="M7 14h3" />
                  </svg>
                </span>

                <div className="dashboard-list__document-copy">
                  <strong className="dashboard-list__document-title">
                    {paiement.charge?.titre ?? paiement.reference ?? 'Paiement'}
                  </strong>
                  <div className="dashboard-list__meta">
                    {paiement.statut ? <span>{paiement.statut}</span> : null}
                    {paiement.montant != null ? <span>{formatCurrency(paiement.montant)}</span> : null}
                    <span>{formatDate(paiement.date_paiement ?? paiement.created_at)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function SkeletonList({ documentMode = false }) {
  return (
    <div className="dashboard-list">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className={`dashboard-list__item dashboard-list__item--static ${documentMode ? 'dashboard-list__item--document' : ''}`}
        >
          {documentMode ? <span className="dashboard-skeleton dashboard-skeleton--icon" /> : null}
          <div className={documentMode ? 'dashboard-list__document-copy' : ''}>
            <span className="dashboard-skeleton dashboard-skeleton--line" />
            <span className="dashboard-skeleton dashboard-skeleton--line dashboard-skeleton--line-short" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div className="dashboard-empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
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

function formatCurrency(value) {
  if (value == null) return '—';
  return `${new Intl.NumberFormat('fr-FR').format(value)} DH`;
}
