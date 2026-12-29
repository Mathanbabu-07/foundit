import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PlusIcon, SearchIcon, SparkIcon } from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import { SkeletonCardGrid } from '../components/ui/Skeleton.jsx';
import { ITEM_CATEGORIES } from '../constants/items.js';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchItems, fetchRecommendations } from '../services/itemService.js';
import './Items.css';

const PAGE_LIMIT = 9;

export default function FoundItemsPage() {
  const { user, isAuthenticated } = useAuth();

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

  const [recommendations, setRecommendations] = useState([]);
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

  useEffect(() => {
    if (!isAuthenticated) {
      setRecommendations([]);
      return undefined;
    }
    const controller = new AbortController();
    fetchRecommendations(3, controller.signal)
      .then((res) => {
        if (res?.success && res.data?.recommendations) {
          setRecommendations(res.data.recommendations);
        }
      })
      .catch(() => {
        // Non-blocking recommendations section
      });
    return () => controller.abort();
  }, [isAuthenticated]);

  const loadItems = useCallback(
    async (signal) => {
      setIsLoading(true);
      setError('');

      try {
        const params = { kind: 'FOUND', page, limit: PAGE_LIMIT, sort };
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
            'Could not load found items right now. Please try again.',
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

  const renderCardFooter = (item) => {
    const isOwner = Boolean(isAuthenticated && user?.id && item.createdBy?.id === user.id);
    const canClaim = !isOwner && item.status === 'OPEN';
    return (
      <div className="card-action-row">
        <Link to={`/items/${item.id}`} className="item-card__cta">
          View details
        </Link>
        {canClaim ? (
          <Button to={`/found-items/${item.id}/claim`} variant="secondary" size="sm">
            Claim this item
          </Button>
        ) : null}
      </div>
    );
  };

  return (
    <div className="page page--padded">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">Found items</h1>
          <p className="page-header__subtitle">
            Search items found by the community. Recognize yours? Submit a claim
            directly — no prior lost report required.
          </p>
        </div>

        <div className="page-header__actions">
          <Button to="/report/found" variant="secondary" size="sm">
            <PlusIcon size={15} />
            Report found item
          </Button>
          <Button to="/lost-items" variant="outline" size="sm">
            Browse lost items
          </Button>
        </div>
      </header>

      {isAuthenticated && recommendations.length > 0 && !hasFilters ? (
        <section className="dashboard-section recommended-section">
          <div className="section-bar">
            <div className="recommended-section__heading">
              <SparkIcon size={18} />
              <h2 className="section-bar__title">
                Recommended for your lost items
              </h2>
            </div>
            <Link to="/matches" className="section-bar__link">
              View all matches
            </Link>
          </div>
          <div className="items-grid">
            {recommendations.map((rec) => {
              const scorePct = Math.round(
                Math.max(0, Math.min(1, Number(rec.similarityScore || 0))) * 100,
              );
              return (
                <ItemCard
                  key={rec.matchId}
                  item={rec.foundItem}
                  footer={
                    <div className="rec-footer">
                      <div className="rec-footer__meta">
                        <Badge tone="teal">{scorePct}/100 match</Badge>
                        <span className="rec-footer__reason">
                          For "{rec.lostItem?.title}"
                        </span>
                      </div>
                      <Button
                        to={`/found-items/${rec.foundItem.id}/claim?matchId=${rec.matchId}&lostItemId=${rec.lostItem?.id || ''}`}
                        variant="secondary"
                        size="sm"
                      >
                        Claim this item
                      </Button>
                    </div>
                  }
                />
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="filter-card">
        <div className="filter-panel filter-panel--extended">
          <input
            type="search"
            aria-label="Search found items"
            placeholder="Search by item name or description..."
            className="form-input"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <input
            type="search"
            aria-label="Filter by location"
            placeholder="Filter by found location..."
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
            <option value="CLAIM_PENDING">Claim pending</option>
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
            aria-label="Sort found items"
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
          Showing {items.length} of {pagination.total} found{' '}
          {pagination.total === 1 ? 'report' : 'reports'}
        </p>
      ) : null}

      {error ? (
        <ErrorState
          title="Could not load found items"
          message={error}
          onRetry={() => loadItems()}
        />
      ) : isLoading ? (
        <SkeletonCardGrid count={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<SearchIcon size={22} />}
          title={hasFilters ? 'No matching found items' : 'No found items yet'}
          description={
            hasFilters
              ? 'Try changing your search terms or clearing the filters.'
              : 'No items are currently reported found.'
          }
          actions={
            hasFilters ? (
              <Button variant="outline" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : (
              <Button to="/report/found" variant="secondary">
                Report a found item
              </Button>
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
                footer={renderCardFooter(item)}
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
  );
}
