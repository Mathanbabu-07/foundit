import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import './LandingPage.css';

export default function NotFoundPage() {
  return (
    <section className="subpage">
      <div className="container">
        <EmptyState
          title="Page not found"
          description="The route you requested does not exist in this Phase 1 preview."
          actions={
            <Button to="/" variant="primary">
              Return home
            </Button>
          }
        />
      </div>
    </section>
  );
}
