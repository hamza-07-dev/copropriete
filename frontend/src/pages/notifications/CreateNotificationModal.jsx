export default function CreateNotificationModal({
  open,
  form,
  users,
  canSelectUsers = false,
  saving,
  error,
  onClose,
  onChange,
  onSubmit,
}) {
  if (!open) return null;

  return (
    <div className="np-modal-overlay" onClick={onClose}>
      <div className="np-modal" onClick={(event) => event.stopPropagation()}>
        <div className="np-modal-header">
          <div>
            <h3>Nouvelle notification</h3>
            <p>Publication reservee a l administrateur et au syndic.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer">x</button>
        </div>

        {error ? <div className="np-error-banner np-modal-error">{error}</div> : null}

        <div className="np-form-group">
          <label htmlFor="notification-title">Titre</label>
          <input
            id="notification-title"
            type="text"
            value={form.titre}
            onChange={(event) => onChange('titre', event.target.value)}
            placeholder="Titre de la notification"
          />
        </div>

        <div className="np-form-group">
          <label htmlFor="notification-message">Message</label>
          <textarea
            id="notification-message"
            rows={4}
            value={form.message}
            onChange={(event) => onChange('message', event.target.value)}
            placeholder="Contenu de la notification"
          />
        </div>

        <div className="np-form-group">
          <label htmlFor="notification-type">Type</label>
          <select
            id="notification-type"
            value={form.type}
            onChange={(event) => onChange('type', event.target.value)}
          >
            <option value="systeme">Systeme</option>
            <option value="incident">Incident</option>
            <option value="paiement">Paiement</option>
            <option value="message">Message</option>
            <option value="document">Document</option>
            <option value="annonce">Annonce</option>
          </select>
        </div>

        <div className="np-form-group">
          <label htmlFor="notification-audience">Destinataires</label>
          <select
            id="notification-audience"
            value={form.audience_type}
            onChange={(event) => onChange('audience_type', event.target.value)}
          >
            <option value="all">Tous les utilisateurs</option>
            {canSelectUsers ? <option value="users">Un utilisateur</option> : null}
          </select>
        </div>

        {canSelectUsers && form.audience_type === 'users' ? (
          <div className="np-form-group">
            <label htmlFor="notification-user">Utilisateur cible</label>
            <select
              id="notification-user"
              value={form.user_ids?.[0] || ''}
              onChange={(event) => onChange('user_ids', event.target.value ? [event.target.value] : [])}
            >
              <option value="">Selectionner un utilisateur</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} - {user.email}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="np-modal-actions">
          <button className="np-modal-cancel" type="button" onClick={onClose} disabled={saving}>
            Annuler
          </button>
          <button className="np-modal-submit" type="button" onClick={onSubmit} disabled={saving}>
            {saving ? 'Envoi...' : 'Publier'}
          </button>
        </div>
      </div>
    </div>
  );
}
