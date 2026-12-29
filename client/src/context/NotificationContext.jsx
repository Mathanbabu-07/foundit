import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { fetchUnreadCount } from '../services/notificationService.js';
import { useAuth } from './AuthContext.jsx';

const NotificationContext = createContext(null);
const POLL_INTERVAL_MS = 30000;

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnread = useCallback(
    async (signal) => {
      if (!isAuthenticated) {
        setUnreadCount(0);
        return;
      }
      try {
        const res = await fetchUnreadCount(signal);
        if (res?.success && typeof res.data?.unreadCount === 'number') {
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // Keep last known count quietly on transient network hiccups
      }
    },
    [isAuthenticated],
  );

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return undefined;
    }

    const controller = new AbortController();
    refreshUnread(controller.signal);

    const interval = setInterval(() => {
      refreshUnread();
    }, POLL_INTERVAL_MS);

    const handleFocus = () => refreshUnread();
    window.addEventListener('focus', handleFocus);

    return () => {
      controller.abort();
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isAuthenticated, refreshUnread]);

  const decrementUnread = useCallback((by = 1) => {
    setUnreadCount((prev) => Math.max(0, prev - by));
  }, []);

  const clearUnread = useCallback(() => {
    setUnreadCount(0);
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        refreshUnread,
        decrementUnread,
        clearUnread,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      'useNotifications must be used inside a NotificationProvider.',
    );
  }
  return context;
};
