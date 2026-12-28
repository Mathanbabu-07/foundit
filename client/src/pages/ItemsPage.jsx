import { useCallback, useEffect, useState } from 'react';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { AlertCircleIcon, PlusIcon, SearchIcon } from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import { ITEM_CATEGORIES } from '../constants/items.js';
import { fetchItems } from '../services/itemService.js';
import './Items.css';

const PAGE_LIMIT = 9;

export default function ItemsPage() {
  const [kind, setKind] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Debounce location search gently
  useEffect(() => {
    const timer = setTimeout(() => {
      setLocationQuery(locationInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [locationInput]);

  const loadItems = useCallback(
    async (signal) => {
      setIsLoading(true);
      setError('');

      try {
        const params = { page, limit: PAGE_LIMIT };
        if (kind) params.kind = kind;
        if (category) params.category = category;
        if (status) params.status = status;
        if (locationQuery) params.location = locationQuery;

        const result = await fetchItems(params, signal);
        if (result?.success && result.data) {
          setItems(result.data.items || []);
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
        setError(err.message || 'Unable to load item reports.');
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [page, kind, category, status, locationQuery],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadItems(controller.signal);
    return () => controller.abort();
  }, [loadItems]);

  const resetFilters = () => {
    setKind('');
    setCategory('');
    setStatus('');
    setLocationInput('');
    setLocationQuery('');
    setPage(1);
  };

  const hasFilters = Boolean(kind || category || status || locationQuery);

  return (
    <section className="items-page">
      <div className="container">
        <header className="items-page__header">
          <div>
            <h1 className="items-page__title">Browse reports</h1>
            <p className="items-page__subtitle">
              Public lost and found reports across your community. Private
              identifying details are never exposed here.
            </p>
          </div>
          <div className="items-page__actions">
            <Button to="/report/lost" variant="outline" size="sm">
              <PlusIcon size={15} />
              Report lost
            </Button>
            <Button to="/report/found" variant="accent" size="sm">
              <PlusIcon size={15} />
              Report found
            </Button>
          </div>
        </header>

        <div className="filter-bar">
          <div className="filter-tabs" role="tablist" aria-label="Filter by report type">
            {[
              { label: 'All reports', value: '' },
              { label: 'Lost items', value: 'LOST' },
              { label: 'Found items', value: 'FOUND' },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={kind === tab.value}
                className={`filter-tab ${kind === tab.value ? 'filter-tab--active' : ''}`}
                onClick={() => {
                  setKind(tab.value);
                  setPage(1);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="filter-controls">
            <input
              type="search"
              aria-label="Search by location"
              placeholder="Search by location..."
              className="form-input"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
            />

            <select
              aria-label="Filter by category"
              className="form-select"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {ITEM_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              className="form-select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="RETURNED">Returned</option>
            </select>

            {hasFilters ? (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Clear
              </Button>
            ) : (
              <span className="pagination__info">
                {pagination.total} {pagination.total === 1 ? 'report' : 'reports'}
              </span>
            )}
          </div>
        </div>

        {error ? (
          <div className="notice notice--error" role="alert">
            <div className="notice__content">
              <AlertCircleIcon />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => loadItems()}>
              Retry
            </Button>
          </div>
        ) : null}

        {isLoading ? (
          <div className="auth-loading" style={{ minHeight: '260px' }}>
            <span className="spinner spinner--dark" aria-hidden="true" />
            <span>Loading item reports...</span>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<SearchIcon size={24} />}
            title={hasFilters ? 'No matching reports' : 'No reports published yet'}
            description={
              hasFilters
                ? 'Try clearing or loosening your filters to see more lost and found reports.'
                : 'Publish the first lost or found item report to populate this board.'
            }
            actions={
              hasFilters ? (
                <Button variant="outline" onClick={resetFilters}>
                  Reset filters
                </Button>
              ) : (
                <>
                  <Button to="/report/lost" variant="primary">
                    Report lost item
                  </Button>
                  <Button to="/report/found" variant="accent">
                    Report found item
                  </Button>
                </>
              )
            }
          />
        ) : (
          <>
            <div className="items-grid">
              {items.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  footer={
                    <>
                      <span className="form-hint">
                        By {item.createdBy?.name || 'Member'}
                      </span>
                      <Button to={`/items/${item.id}`} variant="ghost" size="sm">
                        View details
                      </Button>
                    </>
                  }
                />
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
    </section>
  );
}
