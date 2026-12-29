import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
  InfoIcon,
} from '../components/Icons.jsx';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message, options = {}) => {
      const {
        type = 'info', // 'success' | 'error' | 'warning' | 'info' | 'loading'
        duration = type === 'loading' ? 0 : type === 'error' ? 5500 : 4000,
      } = options;

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);

      if (duration > 0) {
        const timer = setTimeout(() => dismiss(id), duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismiss],
  );

  const value = useMemo(
    () => ({
      notify,
      dismiss,
      success: (msg, opts) => notify(msg, { ...opts, type: 'success' }),
      error: (msg, opts) => notify(msg, { ...opts, type: 'error' }),
      warning: (msg, opts) => notify(msg, { ...opts, type: 'warning' }),
      info: (msg, opts) => notify(msg, { ...opts, type: 'info' }),
      loading: (msg, opts) => notify(msg, { ...opts, type: 'loading' }),
    }),
    [notify, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="toast-viewport"
        role="region"
        aria-label="Notifications"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast--${toast.type}`}
            role={toast.type === 'error' ? 'alert' : 'status'}
          >
            <span className="toast__icon" aria-hidden="true">
              {toast.type === 'success' ? (
                <CheckCircleIcon size={18} />
              ) : toast.type === 'error' || toast.type === 'warning' ? (
                <AlertCircleIcon size={18} />
              ) : toast.type === 'loading' ? (
                <span className="spinner spinner--dark" />
              ) : (
                <InfoIcon size={18} />
              )}
            </span>
            <span className="toast__message">{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
