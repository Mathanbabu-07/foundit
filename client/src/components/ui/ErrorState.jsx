import Button from '../Button.jsx';
import { AlertCircleIcon } from '../Icons.jsx';

export default function ErrorState({
  title = 'Something went wrong',
  message = 'Some services are temporarily unavailable. Please try again later.',
  onRetry,
  action,
}) {
  return (
    <div className="empty-state empty-state--error" role="alert">
      <div className="empty-state__icon empty-state__icon--error" aria-hidden="true">
        <AlertCircleIcon size={22} />
      </div>
      <h2 className="empty-state__title">{title}</h2>
      <p className="empty-state__description">{message}</p>
      <div className="empty-state__actions">
        {typeof onRetry === 'function' ? (
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
        {action}
      </div>
    </div>
  );
}
