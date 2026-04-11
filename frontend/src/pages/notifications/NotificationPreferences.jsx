export default function NotificationPreferences({
  preferences,
  saveSupported,
  saving,
  feedback,
  onToggle,
}) {
  return (
    <div className="np-sc">
      <div className="np-sc-hd">
        <div className="np-sc-ttl">Preferences</div>
      </div>

      <div className="np-sc-body">
        {preferences.map((preference) => (
          <div className="np-pref-row" key={preference.key}>
            <div>
              <div className="np-pref-lbl">{preference.label}</div>
              <div className="np-pref-sub">{preference.description}</div>
            </div>

            <button
              className={`np-toggle ${preference.enabled ? 'on' : 'off'}${saveSupported ? '' : ' disabled'}`}
              type="button"
              aria-pressed={preference.enabled}
              disabled={!saveSupported || saving}
              onClick={() => onToggle(preference.key)}
            >
              <div className="np-toggle-knob" />
            </button>
          </div>
        ))}

        <div className={`np-pref-note${feedback?.type === 'error' ? ' error' : ''}`}>
          {feedback?.message || (saveSupported ? 'Preferences synchronisees.' : 'Aucune route backend de preferences disponible pour le moment.')}
        </div>
      </div>
    </div>
  );
}
