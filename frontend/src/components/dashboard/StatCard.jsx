const ICONS = {
  building: (
    <>
      <path d="M4 20V8l8-4 8 4v12" />
      <path d="M9 20v-5h6v5" />
      <path d="M9 10h.01" />
      <path d="M15 10h.01" />
      <path d="M9 13h.01" />
      <path d="M15 13h.01" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  alert: (
    <>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h16.9a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </>
  ),
  money: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
      <path d="M7 14h3" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M10 21a2.3 2.3 0 0 0 4 0" />
    </>
  ),
  check: (
    <>
      <path d="m5 12 4 4L19 6" />
    </>
  ),
  receipt: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h6" />
    </>
  ),
  doc: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
      <path d="M9 13h6" />
      <path d="M9 17h6" />
    </>
  ),
  tool: (
    <>
      <path d="m14.7 6.3 3 3" />
      <path d="m18.4 2.6-2.7 2.7a4 4 0 0 1-5.7 5.7l-5.8 5.8a2 2 0 0 1-2.8-2.8l5.8-5.8a4 4 0 0 1 5.7-5.7l2.7-2.7" />
    </>
  ),
};

export default function StatCard({ label, value, helper, icon, tone = '#2563eb', loading }) {
  return (
    <article className="dashboard-stat-card">
      <div className="dashboard-stat-card__top">
        <span
          className="dashboard-stat-card__icon"
          style={{ '--stat-tone': tone, backgroundColor: `${tone}18` }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {ICONS[icon] ?? ICONS.grid}
          </svg>
        </span>

        <div className="dashboard-stat-card__content">
          {loading ? (
            <>
              <span className="dashboard-skeleton dashboard-skeleton--value" />
              <span className="dashboard-skeleton dashboard-skeleton--text" />
            </>
          ) : (
            <>
              <strong className="dashboard-stat-card__value" style={{ color: tone }}>
                {value}
              </strong>
              <span className="dashboard-stat-card__helper">{helper}</span>
            </>
          )}
        </div>
      </div>

      <span className="dashboard-stat-card__label">{label}</span>
    </article>
  );
}
