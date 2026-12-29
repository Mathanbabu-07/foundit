import { useCallback, useEffect, useState } from 'react';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PlusIcon, SearchIcon } from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import { SkeletonCardGrid } from '../components/ui/Skeleton.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import { ITEM_CATEGORIES } from '../constants/items.js';
import { fetchItems } from '../services/itemService.js';
import './Items.css';

const PAGE_LIMIT = 9;

export default function ItemsPage() {
  const [kind, setKind] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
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
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadItems = useCallback(
    async (signal) => {
      setIsLoading(true);
      setError('');

      try {
        const params = { page, limit: PAGE_LIMIT, sort };
        if (kind) params.kind = kind;
        if (category) params.category = category;
        if (status) params.status = status;
        if (searchQuery) params.search = searchQuery;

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
            'Some services are temporarily unavailable. Please try again later.',
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [page, kind, category, status, sort, searchQuery],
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
    setSort('newest');
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const hasFilters = Boolean(kind || category || status || searchQuery);

  return (
    <div className="page page--padded">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">Browse items</h1>
          <p className="page-header__subtitle">
            Search open and returned lost and found reports across your
            community.
          </p>
        </div>

        <div className="page-header__actions">
          <Button to="/report/lost" variant="outline" size="sm">
            <PlusIcon size={15} />
            Report lost
          </Button>
          <Button to="/report/found" variant="secondary" size="sm">
            <PlusIcon size={15} />
            Report found
          </Button>
        </div>
      </header>

      <Tabs
        ariaLabel="Filter by report type"
        activeKey={kind}
        onChange={(value) => {
          setKind(value);
          setPage(1);
        }}
        tabs={[
          { key: '', label: 'All reports' },
          { key: 'LOST', label: 'Lost' },
          { key: 'FOUND', label: 'Found' },
        ]}
      />

      <div className="filter-panel">
        <input
          type="search"
          aria-label="Search by title or location"
          placeholder="Search by title or location..."
          className="form-input"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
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

        <select
          aria-label="Sort reports"
          className="form-select"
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
            Clear
          </Button>
        ) : null}
      </div>

      {!isLoading && !error ? (
        <p className="results-meta">
          Showing {items.length} of {pagination.total}{' '}
          {pagination.total === 1 ? 'report' : 'reports'}
        </p>
      ) : null}

      {error ? (
        <ErrorState
          title="Could not load reports"
          message={error}
          onRetry={() => loadItems()}
        />
      ) : isLoading ? (
        <SkeletonCardGrid count={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<SearchIcon size={22} />}
          title={hasFilters ? 'No matching reports' : 'No reports yet'}
          description={
            hasFilters
              ? 'Try changing your search terms or clearing the filters.'
              : 'Be the first to report a lost or found item.'
          }
          actions={
            hasFilters ? (
              <Button variant="outline" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : (
              <>
                <Button to="/report/lost" variant="primary">
                  Report lost item
                </Button>
                <Button to="/report/found" variant="secondary">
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
