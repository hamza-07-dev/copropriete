const ICONS = {
  check: <polyline points="20 6 9 17 4 12" />,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  alert: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></>,
  currency: <><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" /></>,
};

export default function StatCard({ tone, badgeText, badgeClass, value, label, icon }) {
  return (
    <div className="sc">
      <div className="sc-top">
        <div className={`sc-icon ic-${tone}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[icon]}</svg>
        </div>
        <span className={`sc-badge ${badgeClass}`}>{badgeText}</span>
      </div>
      <div className="sc-num">{value}</div>
      <div className="sc-lbl">{label}</div>
    </div>
  );
}
