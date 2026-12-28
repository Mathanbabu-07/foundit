import { useApiStatus } from '../context/ApiStatusContext.jsx';

const STATUS_LABELS = {
  connected: 'Connected',
  checking: 'Checking connection',
  disconnected: 'Disconnected',
};

export default function StatusBadge({ showRetry = true, className = '' }) {
  const { status, environment, error, checkConnection } = useApiStatus();
  const label = STATUS_LABELS[status] || STATUS_LABELS.disconnected;

  const title =
    status === 'connected'
      ? `API connected (${environment || 'development'})`
      : status === 'disconnected'
        ? error || 'Backend is unreachable'
        : 'Checking backend health endpoint';

  return (
    <div
      className={`status-pill status-pill--${status} ${className}`.trim()}
      role="status"
      aria-live="polite"
      title={title}
    >
      <span className="status-pill__dot" aria-hidden="true" />
      <span>Backend: {label}</span>
      {status === 'connected' && environment ? (
        <span aria-hidden="true">({environment})</span>
      ) : null}
      {showRetry && status === 'disconnected' ? (
        <button
          type="button"
          className="status-pill__retry"
          onClick={checkConnection}
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
