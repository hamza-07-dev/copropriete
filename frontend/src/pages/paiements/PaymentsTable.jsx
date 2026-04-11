export default function PaymentsTable({
  rows,
  loading,
  startIndex,
  canValidatePayments,
  canManageCharges,
  onOpenPayment,
  onOpenCharge,
}) {
  return (
    <table>
      <thead>
        <tr>
          <th className="c0">#</th>
          <th className="c1">Référence</th>
          <th className="c2">Lot</th>
          <th className="c3">Résident</th>
          <th className="c4">Date</th>
          <th className="c5">Montant</th>
          <th style={{ width: '12%' }}>Statut</th>
          <th className="c6">Actions</th>
        </tr>
      </thead>
      <tbody>
        {loading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <tr key={index}>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--tiny" /></td>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--line" /></td>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--line" /></td>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--line" /></td>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--tiny" /></td>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--tiny" /></td>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--badge" /></td>
              <td className="payments-skeleton-cell"><span className="payments-skeleton payments-skeleton--tiny" /></td>
            </tr>
          ))
        ) : rows.length === 0 ? (
          <tr>
            <td colSpan={8} className="payments-empty">Aucun paiement</td>
          </tr>
        ) : (
          rows.map((row, index) => (
            <tr key={row.id}>
              <td style={{ color: 'var(--color-text-tertiary)', fontSize: '11px' }}>{String(startIndex + index + 1).padStart(2, '0')}</td>
              <td>
                <div className="ref-cell">
                  <span className="ref-id">{row.reference}</span>
                  <span className="ref-type">{row.type}</span>
                </div>
              </td>
              <td>
                <div className="lot-cell">
                  <div className="lot-pill">{row.lotCode}</div>
                  <span className="payments-lot-text">{row.lotText}</span>
                </div>
              </td>
              <td>
                <div className="owner-cell">
                  <div className="ow-av" style={{ background: row.residentTone.background, color: row.residentTone.color }}>
                    {row.residentInitials}
                  </div>
                  <span className="payments-resident-text">{row.residentName}</span>
                </div>
              </td>
              <td className="payments-date">{formatDate(row.date)}</td>
              <td><span className={`amt ${row.status.key === 'paye' ? 'amt-g' : row.status.key === 'impaye' ? 'amt-r' : ''}`}>{formatMoney(row.amount, row.status.key === 'paye')}</span></td>
              <td><span className={`badge ${row.status.badgeClass}`}><div className={`b-dot ${row.status.dotClass}`} />{row.status.label}</span></td>
              <td>
                <div className="acts">
                  <button
                    className="ab"
                    type="button"
                    onClick={() => onOpenPayment(resolvePaymentMode(row, canValidatePayments), row)}
                    aria-label="Voir ou agir sur le paiement"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      {row.canPay ? (
                        <>
                          <path d="M12 1v22" />
                          <path d="M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" />
                        </>
                      ) : row.payment && canValidatePayments && row.status.key !== 'paye' ? (
                        <polyline points="20 6 9 17 4 12" />
                      ) : (
                        <>
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </>
                      )}
                    </svg>
                  </button>
                  {canManageCharges && row.charge ? (
                    <button className="ab" type="button" onClick={() => onOpenCharge(row.charge)} aria-label="Modifier la charge">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                    </button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}

function resolvePaymentMode(row, canValidatePayments) {
  if (row.canPay) return 'create';
  if (row.payment && canValidatePayments && row.status.key !== 'paye') return 'validate';
  return 'view';
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatMoney(value, paid = false) {
  const amount = `${new Intl.NumberFormat('fr-FR').format(Math.round(value ?? 0))} DH`;
  return paid ? `+${amount}` : amount;
}
