export function buildGlobalConversation(messages) {
  const sortedMessages = [...messages].sort(
    (first, second) => new Date(second.date_message) - new Date(first.date_message)
  );

  return {
    conversationId: 'general',
    title: 'Canal general',
    subtitle: 'Discussion commune',
    unreadCount: 0,
    messages: sortedMessages,
    lastMessage: sortedMessages[0] || null,
  };
}

export function buildGlobalThread(messages) {
  return [...messages].sort((first, second) => new Date(first.date_message) - new Date(second.date_message));
}

export function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatConversationTime(value) {
  if (!value) return '';

  const date = new Date(value);
  const now = new Date();
  const diffMs = now - date;
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes < 1) return 'Maint.';
  if (diffMinutes < 60) return `${diffMinutes} min`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === now.toDateString()) {
    return formatTime(value);
  }

  if (date.toDateString() === yesterday.toDateString()) {
    return 'Hier';
  }

  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

export function formatDateSeparator(value) {
  if (!value) return '';

  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Aujourd\'hui';
  if (date.toDateString() === yesterday.toDateString()) return 'Hier';

  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function groupMessagesByDate(messages) {
  const groups = [];

  messages.forEach((message) => {
    const label = formatDateSeparator(message.date_message);
    const current = groups[groups.length - 1];

    if (!current || current.label !== label) {
      groups.push({ label, items: [message] });
      return;
    }

    current.items.push(message);
  });

  return groups;
}

export function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function getAvatarStyle(id) {
  const palette = [
    { background: '#EAF3DE', color: '#27500A' },
    { background: '#E6F1FB', color: '#185FA5' },
    { background: '#FAEEDA', color: '#854F0B' },
    { background: '#EEEDFE', color: '#534AB7' },
    { background: '#FCEBEB', color: '#A32D2D' },
  ];

  return palette[Math.abs(Number(id || 0)) % palette.length];
}

export function getUserRoleLabel(user) {
  return user?.role?.nom_role || user?.role || '';
}
