import { useCallback, useEffect, useState } from 'react';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PlusIcon, SearchIcon } from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import { SkeletonCardGrid } from '../components/ui/Skeleton.jsx';
import { ITEM_CATEGORIES } from '../constants/items.js';
import { fetchItems } from '../services/itemService.js';
import './Items.css';

const PAGE_LIMIT = 9;

export default function LostItemsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [exactMatch, setExactMatch] = useState(false);
  const [sort, setSort] = useState('newest');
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

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setLocationQuery(locationInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, locationInput]);

  const loadItems = useCallback(
    async (signal) => {
      setIsLoading(true);
      setError('');

      try {
        const params = { kind: 'LOST', page, limit: PAGE_LIMIT, sort };
        if (category) params.category = category;
        if (status) params.status = status;
        if (locationQuery) params.location = locationQuery;
        if (dateFrom) params.dateFrom = dateFrom;
        if (dateTo) params.dateTo = dateTo;
        if (searchQuery) {
          if (exactMatch) params.exactTitle = searchQuery;
          else params.search = searchQuery;
        }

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
        setError(
          err.message ||
            'Could not load lost item reports right now. Please try again.',
        );
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [page, category, status, locationQuery, dateFrom, dateTo, searchQuery, exactMatch, sort],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadItems(controller.signal);
    return () => controller.abort();
  }, [loadItems]);

  const resetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setLocationInput('');
    setLocationQuery('');
    setCategory('');
    setStatus('');
    setDateFrom('');
    setDateTo('');
    setExactMatch(false);
    setSort('newest');
    setPage(1);
  };

  const hasFilters = Boolean(
    searchQuery || locationQuery || category || status || dateFrom || dateTo || exactMatch,
  );

  return (
    <div className="page page--padded">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">Lost items</h1>
          <p className="page-header__subtitle">
            Browse items reported missing by the community. Found something that
            looks familiar? Report it so the owner can be notified.
          </p>
        </div>

        <div className="page-header__actions">
          <Button to="/report/lost" variant="primary" size="sm">
            <PlusIcon size={15} />
            Report lost item
          </Button>
          <Button to="/found-items" variant="outline" size="sm">
            Browse found items
          </Button>
        </div>
      </header>

      <div className="filter-card">
        <div className="filter-panel filter-panel--extended">
          <input
            type="search"
            aria-label="Search lost items"
            placeholder="Search by item name or description..."
            className="form-input"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <input
            type="search"
            aria-label="Filter by location"
            placeholder="Filter by location..."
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
        </div>

        <div className="filter-secondary-row">
          <label className="filter-inline-field">
            <span>From</span>
            <input
              type="date"
              className="form-input form-input--compact"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="filter-inline-field">
            <span>To</span>
            <input
              type="date"
              className="form-input form-input--compact"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="filter-checkbox">
            <input
              type="checkbox"
              checked={exactMatch}
              onChange={(e) => {
                setExactMatch(e.target.checked);
                setPage(1);
              }}
            />
            <span>Exact title match</span>
          </label>
          <select
            aria-label="Sort lost items"
            className="form-select form-select--compact"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
          {hasFilters ? (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {!isLoading && !error ? (
        <p className="results-meta">
          Showing {items.length} of {pagination.total} lost{' '}
          {pagination.total === 1 ? 'report' : 'reports'}
        </p>
      ) : null}

      {error ? (
        <ErrorState
          title="Could not load lost items"
          message={error}
          onRetry={() => loadItems()}
        />
      ) : isLoading ? (
        <SkeletonCardGrid count={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<SearchIcon size={22} />}
          title={hasFilters ? 'No matching lost items' : 'No lost items yet'}
          description={
            hasFilters
              ? 'Try loosening your search terms or clearing the filters.'
              : 'No items are currently reported lost.'
          }
          actions={
            hasFilters ? (
              <Button variant="outline" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : (
              <Button to="/report/lost" variant="primary">
                Report a lost item
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="items-grid">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} />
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
