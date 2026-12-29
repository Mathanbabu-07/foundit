import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function NotFoundPage() {
  return (
    <div className="page page--padded">
      <EmptyState
        title="Page not found"
        description="The page you requested does not exist or may have moved."
        actions={
          <Button to="/" variant="primary">
            Go to home
          </Button>
        }
      />
    </div>
  );
}
