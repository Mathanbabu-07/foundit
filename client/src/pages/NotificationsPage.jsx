import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { BellIcon, TrashIcon } from '../components/Icons.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import { SkeletonLine } from '../components/ui/Skeleton.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import {
  formatRelativeTime,
  getNotificationDestination,
} from '../constants/status.js';
import { useNotifications } from '../context/NotificationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js';
import './Items.css';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { unreadCount, refreshUnread, decrementUnread, clearUnread } =
    useNotifications();

  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(
    async (signal) => {
      setIsLoading(true);
      setError('');

      try {
        const res = await fetchNotifications(
          { page, limit: 15, unreadOnly: tab === 'unread' ? 'true' : undefined },
          signal,
        );
        if (res?.success && res.data) {
          setNotifications(res.data.notifications || []);
          setPagination(
            res.data.pagination || {
              page: 1,
              totalPages: 1,
              hasNextPage: false,
              hasPrevPage: false,
            },
          );
          refreshUnread();
        }
      } catch (err) {
        if (signal?.aborted || err.cause?.code === 'ERR_CANCELED') return;
        setError(err.message || 'Could not load notifications right now.');
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [page, tab, refreshUnread],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadNotifications(controller.signal);
    return () => controller.abort();
  }, [loadNotifications]);

  const handleOpen = async (item) => {
    if (!item.isRead) {
      try {
        await markNotificationRead(item.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        );
        decrementUnread(1);
      } catch {
        // Proceed to target page
      }
    }
    navigate(getNotificationDestination(item));
  };

  const handleMarkRead = async (item) => {
    try {
      await markNotificationRead(item.id);
      setNotifications((prev) =>
        tab === 'unread'
          ? prev.filter((n) => n.id !== item.id)
          : prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      decrementUnread(1);
    } catch (err) {
      toast.error(err.message || 'Could not mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) =>
        tab === 'unread' ? [] : prev.map((n) => ({ ...n, isRead: true })),
      );
      clearUnread();
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(err.message || 'Could not update notifications.');
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteNotification(item.id);
      setNotifications((prev) => prev.filter((n) => n.id !== item.id));
      if (!item.isRead) decrementUnread(1);
    } catch (err) {
      toast.error(err.message || 'Could not delete notification.');
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">Notifications</h1>
          <p className="page-header__subtitle">
            Updates on potential matches, claims, verification questions, and
            handovers.
          </p>
        </div>

        <div className="page-header__actions">
          {unreadCount > 0 ? (
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              Mark all as read
            </Button>
          ) : null}
        </div>
      </header>

      <Tabs
        ariaLabel="Filter notifications"
        activeKey={tab}
        onChange={(next) => {
          setTab(next);
          setPage(1);
        }}
        tabs={[
          { key: 'all', label: 'All' },
          { key: 'unread', label: 'Unread', count: unreadCount },
        ]}
      />

      {error ? (
        <ErrorState
          title="Could not load notifications"
          message={error}
          onRetry={() => loadNotifications()}
        />
      ) : isLoading ? (
        <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <SkeletonLine width="65%" height="18px" />
          <SkeletonLine width="85%" height="14px" />
          <SkeletonLine width="55%" height="18px" />
          <SkeletonLine width="80%" height="14px" />
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<BellIcon size={22} />}
          title={tab === 'unread' ? 'You are all caught up' : 'No notifications yet'}
          description={
            tab === 'unread'
              ? 'There are no unread notifications right now.'
              : 'Matches, new claims, approvals, and handover updates will appear here.'
          }
          actions={
            <Button to="/found-items" variant="outline" size="sm">
              Browse found items
            </Button>
          }
        />
      ) : (
        <>
          <div className="surface-list">
            {notifications.map((n) => (
              <article
                key={n.id}
                className={`notif-row ${!n.isRead ? 'notif-row--unread' : ''}`}
              >
                <button
                  type="button"
                  className="notif-row__content"
                  onClick={() => handleOpen(n)}
                >
                  <div className="notif-row__title-line">
                    {!n.isRead ? (
                      <span className="notif-dot" aria-label="Unread" />
                    ) : null}
                    <span className="surface-list__title">{n.title}</span>
                    <span className="notif-dropdown__time">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <span className="surface-list__meta">{n.message}</span>
                </button>

                <div className="notif-row__actions">
                  {!n.isRead ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkRead(n)}
                    >
                      Mark read
                    </Button>
                  ) : null}
                  <Button
                    variant="danger-outline"
                    size="sm"
                    aria-label="Delete notification"
                    onClick={() => handleDelete(n)}
                  >
                    <TrashIcon size={14} />
                  </Button>
                </div>
              </article>
            ))}
          </div>

          {pagination.totalPages > 1 ? (
            <nav className="pagination" aria-label="Pagination">
              <Button
                variant="outline"
                size="sm"
                disabled={!pagination.hasPrevPage}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                Previous
              </Button>
              <span className="pagination__info">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Next
              </Button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
