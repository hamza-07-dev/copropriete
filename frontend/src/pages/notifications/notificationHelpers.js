export function inferNotificationType(notification) {
  const haystack = `${notification.titre || ''} ${notification.message || ''}`.toLowerCase();

  if (haystack.includes('incident')) return 'incident';
  if (haystack.includes('paiement') || haystack.includes('charge') || haystack.includes('reglement')) return 'paiement';
  if (haystack.includes('message') || haystack.includes('conversation')) return 'message';
  if (haystack.includes('document') || haystack.includes('contrat') || haystack.includes('fichier')) return 'document';
  if (haystack.includes('assemblee') || haystack.includes('ag') || haystack.includes('annonce')) return 'annonce';
  return 'systeme';
}

export function typeLabel(type) {
  const map = {
    incident: 'Incident',
    paiement: 'Paiement',
    message: 'Message',
    document: 'Document',
    annonce: 'Annonce',
    systeme: 'Systeme',
  };

  return map[type] || 'Systeme';
}

export function typeClassName(type) {
  const map = {
    incident: 't-inc',
    paiement: 't-pay',
    message: 't-msg',
    document: 't-doc',
    annonce: 't-ann',
    systeme: 't-sys',
  };

  return map[type] || 't-sys';
}

export function iconClassName(type, notification) {
  if (type === 'incident') {
    return notification.lu ? 'ic-gy' : 'ic-re';
  }

  const map = {
    paiement: 'ic-gr',
    message: 'ic-bl',
    document: 'ic-pu',
    annonce: 'ic-am',
    systeme: 'ic-gy',
  };

  return map[type] || 'ic-gy';
}

export function formatNotificationTime(value) {
  if (!value) return '';

  const date = new Date(value);
  const now = new Date();
  const diffMs = now - date;
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes < 1) return 'Maint.';
  if (diffMinutes < 60) return `${diffMinutes} min`;

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  });
}

export function groupNotificationsByDate(notifications) {
  const groups = [];

  notifications.forEach((notification) => {
    const dateValue = notification.date_notification || notification.created_at;
    const label = formatDateGroup(dateValue);
    const current = groups[groups.length - 1];

    if (!current || current.label !== label) {
      groups.push({ label, items: [notification] });
      return;
    }

    current.items.push(notification);
  });

  return groups;
}

export function formatDateGroup(value) {
  if (!value) return 'Sans date';

  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - 7);

  if (date.toDateString() === today.toDateString()) {
    return `Aujourd'hui - ${date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}`;
  }

  if (date.toDateString() === yesterday.toDateString()) {
    return `Hier - ${date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}`;
  }

  if (date >= startOfWeek) {
    return 'Cette semaine';
  }

  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function buildNotificationStats(notifications) {
  return {
    unread: notifications.filter((notification) => !notification.lu).length,
    incident: notifications.filter((notification) => inferNotificationType(notification) === 'incident').length,
    paiement: notifications.filter((notification) => inferNotificationType(notification) === 'paiement').length,
    message: notifications.filter((notification) => inferNotificationType(notification) === 'message').length,
    document: notifications.filter((notification) => inferNotificationType(notification) === 'document').length,
    systeme: notifications.filter((notification) => inferNotificationType(notification) === 'systeme').length,
  };
}

export function filterNotifications(notifications, statusFilter, typeFilter) {
  return notifications.filter((notification) => {
    const type = inferNotificationType(notification);

    if (statusFilter === 'unread' && notification.lu) return false;
    if (statusFilter === 'read' && !notification.lu) return false;
    if (typeFilter !== 'all' && type !== typeFilter) return false;

    return true;
  });
}

export function inferNotificationLink(notification) {
  const type = inferNotificationType(notification);

  if (type === 'incident') return '/incidents';
  if (type === 'paiement') return '/paiements';
  if (type === 'message') return '/messages';
  if (type === 'document') return '/documents';
  if (type === 'annonce') return '/annonces';
  return null;
}

export function preferenceItems() {
  return [
    { key: 'urgent_incidents', label: 'Incidents urgents', description: 'Alertes immediates', enabled: true },
    { key: 'late_payments', label: 'Paiements en retard', description: 'Rappels automatiques', enabled: true },
    { key: 'new_messages', label: 'Nouveaux messages', description: 'Residents et groupes', enabled: true },
    { key: 'shared_documents', label: 'Documents partages', description: 'Nouveaux fichiers', enabled: false },
    { key: 'system_updates', label: 'Mises a jour systeme', description: 'Maintenance et logs', enabled: false },
    { key: 'security_email', label: 'Emails de securite', description: 'Connexion et mot de passe', enabled: true },
    { key: 'annonces_email', label: 'Emails annonces', description: 'Reunions et annonces de residence', enabled: true },
    { key: 'urgent_incidents_email', label: 'Emails incidents urgents', description: 'Alertes incident par email', enabled: true },
    { key: 'late_payments_email', label: 'Emails financiers', description: 'Paiements et charges par email', enabled: true },
    { key: 'new_messages_email', label: 'Emails messages', description: 'Nouveaux messages par email', enabled: true },
    { key: 'shared_documents_email', label: 'Emails documents', description: 'Nouveaux documents par email', enabled: false },
    { key: 'system_updates_email', label: 'Emails systeme', description: 'Notifications systeme par email', enabled: false },
  ];
}

export function mapPreferencesResponse(preferences) {
  return preferenceItems().map((item) => ({
    ...item,
    enabled: Boolean(preferences?.[item.key] ?? item.enabled),
  }));
}

export function buildPreferencesPayload(preferences) {
  return preferences.reduce((payload, preference) => {
    payload[preference.key] = Boolean(preference.enabled);
    return payload;
  }, {});
}
