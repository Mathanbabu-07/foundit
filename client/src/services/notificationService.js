import api from './api.js';

export const fetchNotifications = async (params = {}, signal) => {
  const response = await api.get('/notifications', { params, signal });
  return response.data;
};

export const fetchUnreadCount = async (signal) => {
  const response = await api.get('/notifications/unread-count', { signal });
  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await api.patch(`/notifications/${id}/read`, {});
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await api.patch('/notifications/read-all', {});
  return response.data;
};

export const deleteNotification = async (id) => {
  const response = await api.delete(`/notifications/${id}`);
  return response.data;
};
