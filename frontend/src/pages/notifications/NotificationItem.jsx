import { iconClassName, formatNotificationTime, inferNotificationLink, inferNotificationType, typeClassName, typeLabel } from './notificationHelpers';

function Icon({ type }) {
  switch (type) {
    case 'incident':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14" />
        </svg>
      );
    case 'paiement':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 1 0 0 7h5a3.5 3.5 0 1 1 0 7H6" />
        </svg>
      );
    case 'message':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'document':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
    case 'annonce':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22 17H2a3 3 0 0 0 3-3V9a7 7 0 0 1 14 0v5a3 3 0 0 0 3 3z" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
  }
}

export default function NotificationItem({ notification, canDelete, onDelete, onOpen, onMarkRead }) {
  const type = inferNotificationType(notification);
  const link = inferNotificationLink(notification);

  return (
    <div
      className={`np-notif-item${notification.lu ? '' : ' unread'}`}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(notification)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(notification);
        }
      }}
    >
      {!notification.lu && <div className="np-unread-dot" />}

      <div className={`np-ni-icon ${iconClassName(type, notification)}`}>
        <Icon type={type} />
      </div>

      <div className="np-ni-body">
        <div className="np-ni-row1">
          <span className={`np-ni-title${notification.lu ? ' read' : ''}`}>{notification.titre}</span>
          <span className="np-ni-time">{formatNotificationTime(notification.date_notification || notification.created_at)}</span>
        </div>

        <div className={`np-ni-desc${notification.lu ? ' read' : ''}`}>{notification.message}</div>

        <div className="np-ni-meta">
          <span className={`np-ni-tag ${typeClassName(type)}`}>{typeLabel(type)}</span>
          {link && <span className="np-ni-link">{linkLabel(type)}</span>}
        </div>
      </div>

      <div className="np-ni-action">
        {!notification.lu ? (
          <button
            className="np-ni-btn"
            type="button"
            aria-label="Marquer comme lu"
            onClick={(event) => {
              event.stopPropagation();
              onMarkRead(notification.id_notification);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </button>
        ) : null}
        {canDelete ? (
          <button
            className="np-ni-btn"
            type="button"
            aria-label="Supprimer"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(notification.id_notification);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}

function linkLabel(type) {
  if (type === 'incident') return "Voir l'incident";
  if (type === 'paiement') return 'Voir le paiement';
  if (type === 'message') return 'Ouvrir la conversation';
  if (type === 'document') return 'Voir le document';
  if (type === 'annonce') return "Voir l'annonce";
  return 'Voir le detail';
}
