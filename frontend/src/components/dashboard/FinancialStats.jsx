export default function FinancialStats({ stats, loading }) {
  const months = buildMonths(stats?.depenses_par_mois ?? []);
  const maxValue = Math.max(...months.map((month) => month.total), 0);

  return (
    <section className="dashboard-panel">
      <header className="dashboard-panel__header">
        <div>
          <h2 className="dashboard-panel__title">Vue financière</h2>
          <p className="dashboard-panel__subtitle">Synthèse des dépenses mensuelles et des impayés.</p>
        </div>
      </header>

      <div className="dashboard-financial">
        <div className="dashboard-financial__highlights">
          <article className="dashboard-financial__tile">
            <span className="dashboard-financial__label">Impayés</span>
            {loading ? (
              <span className="dashboard-skeleton dashboard-skeleton--value" />
            ) : (
              <strong className="dashboard-financial__value">{formatNumber(stats?.impayes_count)}</strong>
            )}
          </article>

          <article className="dashboard-financial__tile">
            <span className="dashboard-financial__label">Solde</span>
            {loading ? (
              <span className="dashboard-skeleton dashboard-skeleton--value" />
            ) : (
              <strong className="dashboard-financial__value dashboard-financial__value--success">
                {formatCurrency(stats?.solde)}
              </strong>
            )}
          </article>
        </div>

        <div className="dashboard-chart">
          {loading ? (
            <div className="dashboard-chart__skeleton">
              {Array.from({ length: 12 }).map((_, index) => (
                <span key={index} className="dashboard-skeleton dashboard-skeleton--bar" />
              ))}
            </div>
          ) : maxValue === 0 ? (
            <EmptyState text="Aucune dépense mensuelle à afficher." />
          ) : (
            <div className="dashboard-chart__bars">
              {months.map((month) => (
                <div key={month.key} className="dashboard-chart__item">
                  <div className="dashboard-chart__bar-wrap">
                    <div
                      className="dashboard-chart__bar"
                      style={{ height: `${Math.max((month.total / maxValue) * 100, month.total > 0 ? 16 : 6)}%` }}
                      title={`${month.label}: ${formatCurrency(month.total)}`}
                    />
                  </div>
                  <span className="dashboard-chart__month">{month.shortLabel}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function EmptyState({ text }) {
  return (
    <div className="dashboard-empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 19h16" />
        <path d="M7 15V9" />
        <path d="M12 15V5" />
        <path d="M17 15v-3" />
      </svg>
      <p>{text}</p>
    </div>
  );
}

function buildMonths(entries) {
  const labels = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

  return labels.map((label, index) => {
    const monthNumber = index + 1;
    const match = entries.find((entry) => Number(entry.mois) === monthNumber);

    return {
      key: monthNumber,
      label,
      shortLabel: label,
      total: Number(match?.total ?? 0),
    };
  });
}

function formatNumber(value) {
  if (value == null) return '—';
  return new Intl.NumberFormat('fr-FR').format(value);
}

function formatCurrency(value) {
  if (value == null) return '—';
  return `${new Intl.NumberFormat('fr-FR').format(value)} DH`;
}
