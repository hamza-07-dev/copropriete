import api from './api';

export const getNotifications    = (page = 1) => api.get(`/notifications?page=${page}`);
export const getUnreadCount      = ()          => api.get('/notifications/unread-count');
export const markAllRead         = ()          => api.put('/notifications/read-all');
export const deleteNotification  = (id)        => api.delete(`/notifications/${id}`);
export const createNotification  = (payload)   => api.post('/notifications', payload);
export const getNotificationPreferences = ()   => api.get('/notification-preferences');
export const updateNotificationPreferences = (payload) => api.put('/notification-preferences', payload);
// GET on a notification auto-marks it as read server-side
export const markRead            = (id)        => api.get(`/notifications/${id}`);

export async function getAllNotifications() {
  const first = await getNotifications(1);
  const paginated = first.data.data;
  const items = [...(paginated?.data || [])];
  const totalPages = paginated?.last_page || 1;

  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) => getNotifications(index + 2))
    );

    rest.forEach(({ data }) => {
      items.push(...(data.data?.data || []));
    });
  }

  return items;
}
