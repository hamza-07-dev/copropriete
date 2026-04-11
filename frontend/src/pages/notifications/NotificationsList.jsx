import NotificationItem from './NotificationItem';
import { groupNotificationsByDate } from './notificationHelpers';

function SkeletonRow() {
  return (
    <div className="np-notif-item">
      <div className="np-sk np-sk-icon" />
      <div className="np-sk-body">
        <div className="np-sk np-sk-line np-sk-line-sm" />
        <div className="np-sk np-sk-line" />
        <div className="np-sk np-sk-line np-sk-line-xs" />
      </div>
    </div>
  );
}

export default function NotificationsList({
  canDelete,
  notifications,
  loading,
  onDelete,
  onOpen,
  onMarkRead,
  onMarkAllRead,
}) {
  const groups = groupNotificationsByDate(notifications);

  return (
    <div className="np-notif-card">
      {loading ? (
        Array.from({ length: 6 }).map((_, index) => <SkeletonRow key={index} />)
      ) : notifications.length ? (
        groups.map((group) => (
          <div key={group.label}>
            <div className="np-date-group-hd">
              <span className="np-dg-lbl">{group.label}</span>
              <div className="np-dg-line" />
              {group.items.some((notification) => !notification.lu) ? (
                <button className="np-group-read-btn" type="button" onClick={onMarkAllRead}>
                  Tout marquer lu
                </button>
              ) : null}
            </div>

            {group.items.map((notification) => (
              <NotificationItem
                key={notification.id_notification}
                canDelete={canDelete}
                notification={notification}
                onDelete={onDelete}
                onOpen={onOpen}
                onMarkRead={onMarkRead}
              />
            ))}
          </div>
        ))
      ) : (
        <div className="np-empty-section">
          <div className="np-empty-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </div>
          <div className="np-empty-lbl">Aucune notification</div>
        </div>
      )}
    </div>
  );
}
