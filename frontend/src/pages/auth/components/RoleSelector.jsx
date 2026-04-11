const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin', icon: 'shield', note: "Ce rôle est attribué par l'administrateur.", disabled: true },
  { value: 'syndic', label: 'Syndic', icon: 'building', note: "Ce rôle est attribué par l'administrateur.", disabled: true },
  { value: 'proprietaire', label: 'Propriétaire', icon: 'key', note: 'Charges, documents et suivi personnel.' },
  { value: 'locataire', label: 'Locataire', icon: 'home', note: 'Informations essentielles et incidents.' },
  { value: 'prestataire', label: 'Prestataire', icon: 'tool', note: 'Interventions et statuts assignés.' },
  { value: 'comptable', label: 'Comptable', icon: 'ledger', note: "Ce rôle est attribué par l'administrateur.", disabled: true },
];

export default function RoleSelector({ value, onChange, onBlur, error, touched }) {
  const isInvalid = touched && !!error;

  return (
    <fieldset className="register-role" aria-describedby={isInvalid ? 'role-error' : undefined}>
      <legend className="register-role__legend">Rôle</legend>
      <p className="register-role__hint">
        Choisissez le profil prévu pour votre compte. Les accès seront appliqués côté plateforme.
      </p>

      <div className="register-role__grid">
        {ROLE_OPTIONS.map((role) => {
          const selected = value === role.value;

          return (
            <label
              key={role.value}
              className={[
                'register-role__card',
                selected ? 'is-selected' : '',
                role.disabled ? 'is-disabled' : '',
                isInvalid ? 'is-error' : '',
              ].filter(Boolean).join(' ')}
            >
              <input
                className="register-role__input"
                type="radio"
                name="role"
                value={role.value}
                checked={selected}
                disabled={role.disabled}
                onChange={onChange}
                onBlur={onBlur}
              />
              <span className="register-role__icon" aria-hidden="true">
                <RoleIcon kind={role.icon} />
              </span>
              <span className="register-role__content">
                <span className="register-role__label">{role.label}</span>
                <span className="register-role__note">{role.note}</span>
              </span>
            </label>
          );
        })}
      </div>

      <div id="role-error" className="register-field__message" aria-live="polite">
        {isInvalid ? error : ''}
      </div>
    </fieldset>
  );
}

function RoleIcon({ kind }) {
  const iconMap = {
    shield: (
      <path d="M12 3l6 2.4V11c0 4.1-2.5 7.2-6 8.8C8.5 18.2 6 15.1 6 11V5.4L12 3z" />
    ),
    building: (
      <>
        <path d="M4 20h16" />
        <path d="M7 20V7l5-3 5 3v13" />
        <path d="M10 20v-5h4v5" />
      </>
    ),
    key: (
      <>
        <circle cx="8.5" cy="11.5" r="3.5" />
        <path d="M12 11.5h7" />
        <path d="M16 11.5v2" />
        <path d="M18 11.5v2" />
      </>
    ),
    home: (
      <>
        <path d="M4 10.5L12 4l8 6.5" />
        <path d="M6 9.5V20h12V9.5" />
        <path d="M10 20v-5h4v5" />
      </>
    ),
    tool: (
      <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l2.6-2.6a5.5 5.5 0 01-7.5 7.5l-5.9 5.9a2 2 0 01-2.8-2.8l5.9-5.9a5.5 5.5 0 017.5-7.5l-2.8 2.4z" />
    ),
    ledger: (
      <>
        <rect x="5" y="4" width="14" height="16" rx="2" />
        <path d="M9 8h6" />
        <path d="M9 12h6" />
        <path d="M9 16h3" />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 24 24" className="register-role__icon-svg">
      {iconMap[kind]}
    </svg>
  );
}
