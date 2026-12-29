import { useCallback, useEffect, useState } from 'react';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { SparkIcon } from '../components/Icons.jsx';
import MatchCard from '../components/MatchCard.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import { SkeletonCardGrid } from '../components/ui/Skeleton.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import { fetchMatches } from '../services/matchService.js';
import './Items.css';

const PAGE_LIMIT = 9;

export default function MatchesPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [matches, setMatches] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMatches = useCallback(
    async (signal) => {
      setIsLoading(true);
      setError('');

      try {
        const params = { page, limit: PAGE_LIMIT };
        if (statusFilter) params.status = statusFilter;

        const result = await fetchMatches(params, signal);
        if (result?.success && result.data) {
          setMatches(result.data.matches || []);
          setPagination(
            result.data.pagination || {
              page: 1,
              totalPages: 1,
              total: 0,
              hasNextPage: false,
              hasPrevPage: false,
            },
          );
        }
      } catch (err) {
        if (signal?.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(
          err.message ||
            'Some services are temporarily unavailable. Please try again later.',
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [page, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadMatches(controller.signal);
    return () => controller.abort();
  }, [loadMatches]);

  const strongMatches = matches.filter((m) => (m.similarityScore ?? 0) >= 0.8);
  const otherMatches = matches.filter((m) => (m.similarityScore ?? 0) < 0.8);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">My matches</h1>
          <p className="page-header__subtitle">
            These reports share similar item descriptions and visual
            characteristics. Similarity scores are not probabilities or proof of
            ownership.
          </p>
        </div>

        <div className="page-header__actions">
          <Button to="/items" variant="outline" size="sm">
            Browse items
          </Button>
          <Button to="/report/lost" variant="primary" size="sm">
            Report item
          </Button>
        </div>
      </header>

      <Tabs
        ariaLabel="Filter matches by status"
        activeKey={statusFilter}
        onChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }}
        tabs={[
          { key: '', label: 'All matches' },
          { key: 'CANDIDATE', label: 'New' },
          { key: 'ACCEPTED', label: 'Accepted' },
          { key: 'CLOSED', label: 'Reviewed' },
          { key: 'REJECTED', label: 'Dismissed' },
        ]}
      />

      {error ? (
        <ErrorState
          title="Could not load matches"
          message={error}
          onRetry={() => loadMatches()}
        />
      ) : isLoading ? (
        <SkeletonCardGrid count={3} />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={<SparkIcon size={22} />}
          title="No potential matches yet"
          description="No potential matches yet. FoundIt will check new reports for possible matches."
          actions={
            <>
              <Button to="/items" variant="outline">
                Browse items
              </Button>
              <Button to="/report/lost" variant="primary">
                Report lost item
              </Button>
            </>
          }
        />
      ) : (
        <>
          {strongMatches.length > 0 ? (
            <section className="dashboard-section">
              <div className="section-bar">
                <h2 className="section-bar__title">Strong potential matches</h2>
                <span className="results-meta" style={{ margin: 0 }}>
                  {strongMatches.length} found
                </span>
              </div>
              <div className="items-grid">
                {strongMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </section>
          ) : null}

          {otherMatches.length > 0 ? (
            <section className="dashboard-section">
              <div className="section-bar">
                <h2 className="section-bar__title">
                  {strongMatches.length > 0
                    ? 'Other possible matches'
                    : 'Possible matches'}
                </h2>
                <span className="results-meta" style={{ margin: 0 }}>
                  {otherMatches.length} found
                </span>
              </div>
              <div className="items-grid">
                {otherMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </section>
          ) : null}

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
