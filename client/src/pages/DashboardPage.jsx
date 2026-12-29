import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { PinIcon, SearchIcon, ShieldIcon, SparkIcon } from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import MatchCard from '../components/MatchCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import { SkeletonCardGrid, SkeletonStatGrid } from '../components/ui/Skeleton.jsx';
import { formatItemDate } from '../constants/items.js';
import { getClaimStatusMeta } from '../constants/status.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { fetchMyClaims } from '../services/claimService.js';
import { fetchMyItems } from '../services/itemService.js';
import { fetchMatches } from '../services/matchService.js';
import './Items.css';

export default function DashboardPage() {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();

  const [items, setItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [matchCount, setMatchCount] = useState(0);
  const [claims, setClaims] = useState([]);
  const [stats, setStats] = useState({ total: 0, lost: 0, found: 0, returned: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (signal) => {
    setIsLoading(true);
    setError('');

    try {
      const [itemsRes, matchesRes, claimsRes] = await Promise.all([
        fetchMyItems(signal),
        fetchMatches({ limit: 3 }, signal),
        fetchMyClaims(signal),
      ]);

      if (itemsRes?.success && itemsRes.data) {
        setItems(itemsRes.data.items || []);
        setStats(
          itemsRes.data.stats || { total: 0, lost: 0, found: 0, returned: 0 },
        );
      }

      if (matchesRes?.success && matchesRes.data) {
        setMatches(matchesRes.data.matches || []);
        setMatchCount(matchesRes.data.pagination?.total ?? 0);
      }

      if (claimsRes?.success && claimsRes.data) {
        setClaims(claimsRes.data.claims || []);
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
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const pendingClaimsCount = claims.filter((c) =>
    [
      'UNDER_REVIEW',
      'PRELIMINARILY_ACCEPTED',
      'QUESTION_PENDING',
      'ANSWER_SUBMITTED',
      'MANUAL_REVIEW',
    ].includes(c.claimStatus),
  ).length;

  const recentReports = items.slice(0, 3);
  const recentClaims = claims.slice(0, 3);
  const firstName = user?.name?.trim()?.split(/\s+/)[0] || 'there';

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">Welcome back, {firstName}</h1>
          <p className="page-header__subtitle">
            Track your lost and found reports, matches, claims, and updates.
          </p>
        </div>

        <div className="page-header__actions">
          <Button to="/report/lost" variant="primary">
            <SearchIcon size={16} />
            Report lost item
          </Button>
          <Button to="/report/found" variant="secondary">
            <PinIcon size={16} />
            Report found item
          </Button>
          <Button to="/found-items" variant="outline">
            Browse found items
          </Button>
        </div>
      </header>

      {error ? (
        <ErrorState
          title="Could not load your dashboard"
          message={error}
          onRetry={() => loadDashboard()}
        />
      ) : null}

      {isLoading ? (
        <SkeletonStatGrid count={5} />
      ) : (
        <section className="stats-grid stats-grid--five" aria-label="Activity summary">
          <Link to="/activity?tab=reports" className="stat-card">
            <span className="stat-card__label">Lost reports</span>
            <span className="stat-card__value">{stats.lost}</span>
          </Link>
          <Link to="/activity?tab=reports" className="stat-card">
            <span className="stat-card__label">Found reports</span>
            <span className="stat-card__value">{stats.found}</span>
          </Link>
          <Link to="/matches" className="stat-card">
            <span className="stat-card__label">Potential matches</span>
            <span className="stat-card__value">{matchCount}</span>
          </Link>
          <Link to="/activity?tab=claims" className="stat-card">
            <span className="stat-card__label">Pending claims</span>
            <span className="stat-card__value">{pendingClaimsCount}</span>
          </Link>
          <Link to="/notifications" className="stat-card">
            <span className="stat-card__label">Unread updates</span>
            <span className="stat-card__value">{unreadCount}</span>
          </Link>
        </section>
      )}

      {/* Recent Potential Matches */}
      <section className="dashboard-section">
        <div className="section-bar">
          <h2 className="section-bar__title">Recent potential matches</h2>
          <Link to="/matches" className="section-bar__link">
            View all matches
          </Link>
        </div>

        {isLoading ? (
          <SkeletonCardGrid count={3} />
        ) : matches.length === 0 ? (
          <EmptyState
            icon={<SparkIcon size={22} />}
            title="No potential matches yet"
            description="FoundIt checks new reports continuously, or browse Found Items directly."
            actions={
              <Button to="/found-items" variant="outline" size="sm">
                Browse found items
              </Button>
            }
          />
        ) : (
          <div className="items-grid">
            {matches.map((match) => (
              <MatchCard key={match.id} match={match} compact />
            ))}
          </div>
        )}
      </section>

      {/* Recent Reports */}
      <section className="dashboard-section">
        <div className="section-bar">
          <h2 className="section-bar__title">Recent reports</h2>
          <Link to="/activity?tab=reports" className="section-bar__link">
            Manage reports
          </Link>
        </div>

        {isLoading ? (
          <SkeletonCardGrid count={3} />
        ) : recentReports.length === 0 ? (
          <EmptyState
            icon={<SearchIcon size={22} />}
            title="No reports yet"
            description="Post a lost or found item with a photograph to get started."
            actions={
              <>
                <Button to="/report/lost" variant="primary" size="sm">
                  Report lost item
                </Button>
                <Button to="/report/found" variant="secondary" size="sm">
                  Report found item
                </Button>
              </>
            }
          />
        ) : (
          <div className="items-grid">
            {recentReports.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* Recent Claim Activity */}
      <section className="dashboard-section">
        <div className="section-bar">
          <h2 className="section-bar__title">Recent claim activity</h2>
          <Link to="/activity?tab=claims" className="section-bar__link">
            View all claims
          </Link>
        </div>

        {isLoading ? null : recentClaims.length === 0 ? (
          <EmptyState
            icon={<ShieldIcon size={22} />}
            title="No claims in progress"
            description="Claims appear here when you claim a found item or review one submitted for your report."
            actions={
              <Button to="/found-items" variant="outline" size="sm">
                Browse found items
              </Button>
            }
          />
        ) : (
          <div className="surface-list">
            {recentClaims.map((claim) => {
              const meta = getClaimStatusMeta(claim.claimStatus);
              return (
                <Link
                  key={claim.id}
                  to={`/claims/${claim.id}`}
                  className="surface-list__row"
                >
                  <div className="surface-list__main">
                    <span className="surface-list__title">
                      {claim.foundItem?.title || claim.claimedItemName || 'Found item claim'}
                    </span>
                    <span className="surface-list__meta">
                      {claim.role === 'CLAIMANT' ? 'Your claim' : 'Incoming claim'} ·{' '}
                      {formatItemDate(claim.createdAt)}
                    </span>
                  </div>
                  <div className="surface-list__right">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
