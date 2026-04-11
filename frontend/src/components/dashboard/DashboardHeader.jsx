import { Link } from 'react-router-dom';

export default function DashboardHeader({
  user,
  roleLabel,
  roleTone,
  currentDate,
  action,
}) {
  const initials = user?.name
    ? user.name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? 'Utilisateur';

  return (
    <section className="dashboard-header">
      <div className="dashboard-header__glow dashboard-header__glow--one" aria-hidden="true" />
      <div className="dashboard-header__glow dashboard-header__glow--two" aria-hidden="true" />

      <div className="dashboard-header__identity">
        <div
          className="dashboard-header__avatar"
          style={{ '--avatar-bg': roleTone.background, '--avatar-color': roleTone.color }}
        >
          {initials}
        </div>

        <div className="dashboard-header__copy">
          <p className="dashboard-header__eyebrow">Tableau de bord</p>
          <h1 className="dashboard-header__title">Bonjour, {firstName}</h1>
          <div className="dashboard-header__meta">
            <span
              className="dashboard-header__badge"
              style={{ '--badge-bg': roleTone.background, '--badge-color': roleTone.color }}
            >
              {roleLabel}
            </span>
            <span className="dashboard-header__date">{currentDate}</span>
          </div>
        </div>
      </div>

      {action ? (
        <Link className="dashboard-header__action" to={action.to}>
          {action.label}
        </Link>
      ) : null}
    </section>
  );
}
