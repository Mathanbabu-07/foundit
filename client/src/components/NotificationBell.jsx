import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  formatRelativeTime,
  getNotificationDestination,
} from '../constants/status.js';
import { useNotifications } from '../context/NotificationContext.jsx';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js';
import { BellIcon } from './Icons.jsx';

export default function NotificationBell({ align = 'left' }) {
  const navigate = useNavigate();
  const { unreadCount, refreshUnread, decrementUnread, clearUnread } =
    useNotifications();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const toggleOpen = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      try {
        const res = await fetchNotifications({ page: 1, limit: 6 });
        if (res?.success && res.data) {
          setItems(res.data.notifications || []);
          refreshUnread();
        }
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleOpenNotification = async (notification) => {
    setOpen(false);
    if (!notification.isRead) {
      try {
        await markNotificationRead(notification.id);
        setItems((prev) =>
          prev.map((n) =>
            n.id === notification.id ? { ...n, isRead: true } : n,
          ),
        );
        decrementUnread(1);
      } catch {
        // Proceed with navigation even if read update failed transiently
      }
    }
    navigate(getNotificationDestination(notification));
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      clearUnread();
    } catch {
      // Quietly ignore
    }
  };

  return (
    <div className="notif-bell" ref={wrapperRef}>
      <button
        type="button"
        className="notif-bell__btn"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={toggleOpen}
      >
        <BellIcon size={18} />
        {unreadCount > 0 ? (
          <span className="notif-bell__badge" aria-hidden="true">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className={`notif-dropdown ${align === 'right' ? 'notif-dropdown--right' : ''}`}
          role="menu"
        >
          <div className="notif-dropdown__header">
            <span className="notif-dropdown__title">Notifications</span>
            {unreadCount > 0 ? (
              <button
                type="button"
                className="notif-dropdown__action"
                onClick={handleMarkAllRead}
              >
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="notif-dropdown__list">
            {loading ? (
              <p className="notif-dropdown__empty">Loading updates...</p>
            ) : items.length === 0 ? (
              <p className="notif-dropdown__empty">
                No notifications yet. Matches and claim updates will appear here.
              </p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  role="menuitem"
                  className={`notif-dropdown__item ${!n.isRead ? 'notif-dropdown__item--unread' : ''}`}
                  onClick={() => handleOpenNotification(n)}
                >
                  <span className="notif-dropdown__item-top">
                    <span className="notif-dropdown__item-title">{n.title}</span>
                    <span className="notif-dropdown__time">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </span>
                  <span className="notif-dropdown__msg">{n.message}</span>
                </button>
              ))
            )}
          </div>

          <div className="notif-dropdown__footer">
            <Link
              to="/notifications"
              className="section-bar__link"
              onClick={() => setOpen(false)}
            >
              View all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
