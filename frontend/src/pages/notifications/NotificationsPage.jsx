import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getAllUsers } from '../../services/userService';
import {
  createNotification,
  deleteNotification,
  getAllNotifications,
  getNotificationPreferences,
  markAllRead,
  markRead,
  updateNotificationPreferences,
} from '../../services/notificationService';
import CreateNotificationModal from './CreateNotificationModal';
import NotificationFilters from './NotificationFilters';
import NotificationsList from './NotificationsList';
import NotificationPreferences from './NotificationPreferences';
import {
  buildNotificationStats,
  buildPreferencesPayload,
  filterNotifications,
  inferNotificationLink,
  mapPreferencesResponse,
  preferenceItems,
} from './notificationHelpers';
import './notifications.css';

const INITIAL_FORM = {
  titre: '',
  message: '',
  type: 'systeme',
  audience_type: 'all',
  user_ids: [],
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { isAdmin, isSyndic, user } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [savingNotification, setSavingNotification] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [preferences, setPreferences] = useState(preferenceItems());
  const [preferenceFeedback, setPreferenceFeedback] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_FORM);
  const [createError, setCreateError] = useState('');

  const loadNotifications = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const allNotifications = await getAllNotifications();
      setNotifications(allNotifications);
    } catch {
      setError('Impossible de charger les notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) {
      setUsers([]);
      return;
    }

    try {
      const allUsers = await getAllUsers();
      setUsers(allUsers);
    } catch {
      setUsers([]);
    }
  }, [isAdmin]);

  const loadPreferences = useCallback(async () => {
    try {
      const response = await getNotificationPreferences();
      setPreferences(mapPreferencesResponse(response.data.data));
      setPreferenceFeedback(null);
    } catch {
      setPreferenceFeedback({
        type: 'error',
        message: 'Impossible de charger les preferences.',
      });
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    loadUsers();
    loadPreferences();
  }, [loadNotifications, loadPreferences, loadUsers]);

  const filteredNotifications = useMemo(
    () => filterNotifications(notifications, statusFilter, typeFilter),
    [notifications, statusFilter, typeFilter]
  );

  const stats = useMemo(() => buildNotificationStats(notifications), [notifications]);

  const canMarkRead = Boolean(user);
  const canCreateNotifications = isAdmin || isSyndic;

  const handleMarkAllRead = async () => {
    if (!canMarkRead) return;

    setMarkingAll(true);

    try {
      await markAllRead();
      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          lu: true,
          read_at: notification.read_at || new Date().toISOString(),
        }))
      );
    } catch {
      setError('Impossible de marquer toutes les notifications comme lues.');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleMarkOneRead = async (id) => {
    if (!canMarkRead) return;

    try {
      await markRead(id);
      setNotifications((current) =>
        current.map((notification) =>
          notification.id_notification === id
            ? { ...notification, lu: true, read_at: notification.read_at || new Date().toISOString() }
            : notification
        )
      );
    } catch {
      setError('Impossible de marquer cette notification comme lue.');
    }
  };

  const handleOpenNotification = async (notification) => {
    if (!notification.lu && canMarkRead) {
      await handleMarkOneRead(notification.id_notification);
    }

    const link = inferNotificationLink(notification);
    if (link) {
      navigate(link);
    }
  };

  const handleDeleteNotification = async (id) => {
    if (!canCreateNotifications) return;

    try {
      await deleteNotification(id);
      setNotifications((current) =>
        current.filter((notification) => notification.id_notification !== id)
      );
      setSuccess('Notification supprimee.');
    } catch {
      setError('Impossible de supprimer cette notification.');
    }
  };

  const handleDeleteAllVisible = async () => {
    if (!isAdmin) return;

    try {
      await Promise.all(filteredNotifications.map((notification) => deleteNotification(notification.id_notification)));
      setNotifications((current) =>
        current.filter(
          (notification) =>
            !filteredNotifications.some((candidate) => candidate.id_notification === notification.id_notification)
        )
      );
      setSuccess('Notifications supprimees.');
    } catch {
      setError('Impossible d effacer les notifications visibles.');
    }
  };

  const handleChangeForm = (field, value) => {
    setCreateForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'audience_type' && value === 'all' ? { user_ids: [] } : {}),
    }));
  };

  const handleOpenCreate = () => {
    setCreateForm(INITIAL_FORM);
    setCreateError('');
    setSuccess('');
    setIsCreateOpen(true);
  };

  const handleSubmitCreate = async () => {
    if (!isAdmin) return;

    if (!createForm.titre.trim() || !createForm.message.trim()) {
      setCreateError('Le titre et le message sont obligatoires.');
      return;
    }

    if (createForm.audience_type === 'users' && !createForm.user_ids.length) {
      setCreateError('Selectionnez un utilisateur destinataire.');
      return;
    }

    setSavingNotification(true);
    setCreateError('');

    try {
      await createNotification({
        titre: createForm.titre.trim(),
        message: createForm.message.trim(),
        type: createForm.type,
        audience_type: createForm.audience_type,
        ...(createForm.audience_type === 'users'
          ? { user_ids: createForm.user_ids.map((id) => Number(id)) }
          : {}),
      });

      setIsCreateOpen(false);
      setCreateForm(INITIAL_FORM);
      setSuccess('Notification publiee avec succes.');
      await loadNotifications({ silent: true });
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Impossible de creer la notification.');
    } finally {
      setSavingNotification(false);
    }
  };

  const handleTogglePreference = async (key) => {
    const previousPreferences = preferences;
    const nextPreferences = previousPreferences.map((preference) =>
      preference.key === key ? { ...preference, enabled: !preference.enabled } : preference
    );

    setPreferences(nextPreferences);
    setSavingPreferences(true);
    setPreferenceFeedback(null);

    try {
      await updateNotificationPreferences(buildPreferencesPayload(nextPreferences));
      setPreferenceFeedback({
        type: 'success',
        message: 'Preferences enregistrees.',
      });
    } catch {
      setPreferences(previousPreferences);
      setPreferenceFeedback({
        type: 'error',
        message: 'Impossible d enregistrer les preferences.',
      });
    } finally {
      setSavingPreferences(false);
    }
  };

  return (
    <div className="np-page">
      <div className="np-main-grid">
        <div className="np-notif-col">
          <div className="np-page-hd">
            <div className="np-ph-left">
              <div className="np-ph-title">Notifications</div>
              <div className="np-ph-sub">
                {stats.unread} non lues sur {notifications.length} notifications
              </div>
            </div>

            <div className="np-ph-actions">
              {canMarkRead ? (
                <button className="np-btn-ghost" type="button" onClick={handleMarkAllRead} disabled={markingAll || !stats.unread}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  {markingAll ? 'Traitement...' : 'Tout marquer comme lu'}
                </button>
              ) : null}

              {canCreateNotifications ? (
                <button className="np-btn-ghost" type="button" onClick={handleOpenCreate}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Nouvelle notification
                </button>
              ) : null}

              {isAdmin ? (
                <button className="np-btn-ghost" type="button" onClick={handleDeleteAllVisible} disabled={!filteredNotifications.length}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                  Effacer tout
                </button>
              ) : null}

              <button className="np-btn-ghost" type="button" onClick={() => loadNotifications({ silent: true })} disabled={refreshing}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <polyline points="23 4 23 10 17 10" />
                  <polyline points="1 20 1 14 7 14" />
                  <path d="M3.51 9a9 9 0 0 1 14.13-3.36L23 10" />
                  <path d="M20.49 15a9 9 0 0 1-14.13 3.36L1 14" />
                </svg>
                {refreshing ? 'Actualisation...' : 'Actualiser'}
              </button>
            </div>
          </div>

          {error ? <div className="np-error-banner">{error}</div> : null}
          {success ? <div className="np-success-banner">{success}</div> : null}

          <NotificationFilters
            statusFilter={statusFilter}
            typeFilter={typeFilter}
            unreadCount={stats.unread}
            onStatusChange={setStatusFilter}
            onTypeChange={setTypeFilter}
          />

          <NotificationsList
            canDelete={isAdmin}
            notifications={filteredNotifications}
            loading={loading}
            onDelete={handleDeleteNotification}
            onOpen={handleOpenNotification}
            onMarkRead={handleMarkOneRead}
            onMarkAllRead={handleMarkAllRead}
          />
        </div>

        <div className="np-side-col">
          <div className="np-sc">
            <div className="np-sc-hd">
              <div className="np-sc-ttl">Resume</div>
            </div>
            <div className="np-sc-body">
              <SummaryRow color="#1A56DB" label="Non lues" value={stats.unread} strong />
              <SummaryRow color="#E24B4A" label="Incidents" value={stats.incident} />
              <SummaryRow color="#3B6D11" label="Paiements" value={stats.paiement} />
              <SummaryRow color="#185FA5" label="Messages" value={stats.message} />
              <SummaryRow color="#534AB7" label="Documents" value={stats.document} />
              <SummaryRow color="#888780" label="Systeme" value={stats.systeme} />
            </div>
          </div>

          <NotificationPreferences
            preferences={preferences}
            saveSupported={true}
            saving={savingPreferences}
            feedback={preferenceFeedback}
            onToggle={handleTogglePreference}
          />
        </div>
      </div>

      <CreateNotificationModal
        open={isCreateOpen}
        form={createForm}
        users={users}
        canSelectUsers={isAdmin}
        saving={savingNotification}
        error={createError}
        onClose={() => setIsCreateOpen(false)}
        onChange={handleChangeForm}
        onSubmit={handleSubmitCreate}
      />
    </div>
  );
}

function SummaryRow({ color, label, value, strong = false }) {
  return (
    <div className="np-summary-row">
      <div className="np-sr-left">
        <div className="np-sr-dot" style={{ background: color }} />
        {label}
      </div>
      <span className="np-sr-val" style={strong ? { color } : undefined}>{value}</span>
    </div>
  );
}
