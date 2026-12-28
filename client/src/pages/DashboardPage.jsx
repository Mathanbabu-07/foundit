import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  AlertCircleIcon,
  LogOutIcon,
  PinIcon,
  SearchIcon,
  ShieldIcon,
  UserIcon,
} from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchMyItems } from '../services/itemService.js';
import './Auth.css';
import './Items.css';

const formatMemberSince = (isoDate) => {
  if (!isoDate) return 'Just now';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Recently';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    lost: 0,
    found: 0,
    returned: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const loadDashboard = async () => {
      setIsLoading(true);
      setError('');

      try {
        const result = await fetchMyItems(controller.signal);
        if (result?.success && result.data) {
          setItems(result.data.items || []);
          setStats(
            result.data.stats || { total: 0, lost: 0, found: 0, returned: 0 },
          );
        }
      } catch (err) {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(err.message || 'Unable to load dashboard statistics.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadDashboard();
    return () => controller.abort();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const recentItems = items.slice(0, 3);

  return (
    <section className="dashboard">
      <div className="container">
        <header className="dashboard__header">
          <div>
            <h1 className="dashboard__title">
              Welcome, {user?.name || 'FoundIt Member'}
            </h1>
            <p className="dashboard__subtitle">
              Track your lost and found reports and manage item statuses.
            </p>
          </div>

          <div className="dashboard__header-actions">
            <StatusBadge />
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOutIcon size={16} />
              Log out
            </Button>
          </div>
        </header>

        <div className="quick-actions">
          <Button to="/report/lost" variant="primary" size="lg">
            <SearchIcon size={17} />
            Report Lost Item
          </Button>
          <Button to="/report/found" variant="accent" size="lg">
            <PinIcon size={17} />
            Report Found Item
          </Button>
          <Button to="/my-reports" variant="outline" size="lg">
            Manage my reports
          </Button>
          <Button to="/items" variant="ghost" size="lg">
            Browse all items
          </Button>
        </div>

        {error ? (
          <div className="notice notice--error" role="alert">
            <div className="notice__content">
              <AlertCircleIcon />
              <span>{error}</span>
            </div>
          </div>
        ) : null}

        <div className="stats-grid" aria-label="Your report statistics">
          <div className="stat-card">
            <span className="stat-card__label">Total reports</span>
            <span className="stat-card__value">
              {isLoading ? '—' : stats.total}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-card__label">Lost reports</span>
            <span className="stat-card__value">
              {isLoading ? '—' : stats.lost}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-card__label">Found reports</span>
            <span className="stat-card__value">
              {isLoading ? '—' : stats.found}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-card__label">Returned items</span>
            <span className="stat-card__value">
              {isLoading ? '—' : stats.returned}
            </span>
          </div>
        </div>

        <div className="dashboard-section-header">
          <h2 className="dashboard-section-title">Recent reports</h2>
          {items.length > 0 ? (
            <Link to="/my-reports" className="auth-switch__link">
              View all ({items.length})
            </Link>
          ) : null}
        </div>

        {isLoading ? (
          <div className="auth-loading" style={{ minHeight: '200px' }}>
            <span className="spinner spinner--dark" aria-hidden="true" />
            <span>Loading your recent reports...</span>
          </div>
        ) : recentItems.length === 0 ? (
          <div style={{ marginBottom: '2rem' }}>
            <EmptyState
              title="No item reports yet"
              description="Submit a lost or found item report with a photo to see it here and track its status."
              actions={
                <>
                  <Button to="/report/lost" variant="primary">
                    Report lost item
                  </Button>
                  <Button to="/report/found" variant="accent">
                    Report found item
                  </Button>
                </>
              }
            />
          </div>
        ) : (
          <div className="items-grid" style={{ marginBottom: '2.25rem' }}>
            {recentItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                footer={
                  <>
                    <span className="form-hint">{item.status}</span>
                    <Button to={`/items/${item.id}`} variant="ghost" size="sm">
                      View details
                    </Button>
                  </>
                }
              />
            ))}
          </div>
        )}

        <div className="dashboard__grid">
          <article className="info-card">
            <h2 className="info-card__title">
              <UserIcon size={18} />
              Account profile
            </h2>
            <dl className="info-list">
              <div className="info-list__row">
                <dt className="info-list__label">Full name</dt>
                <dd className="info-list__value">{user?.name}</dd>
              </div>
              <div className="info-list__row">
                <dt className="info-list__label">Email address</dt>
                <dd className="info-list__value">{user?.email}</dd>
              </div>
              <div className="info-list__row">
                <dt className="info-list__label">Member since</dt>
                <dd className="info-list__value">
                  {formatMemberSince(user?.createdAt)}
                </dd>
              </div>
            </dl>
          </article>

          <article className="info-card">
            <h2 className="info-card__title">
              <ShieldIcon size={18} />
              Session status
            </h2>
            <dl className="info-list">
              <div className="info-list__row">
                <dt className="info-list__label">Authentication</dt>
                <dd className="info-list__value">Active JWT Bearer session</dd>
              </div>
              <div className="info-list__row">
                <dt className="info-list__label">Account ID</dt>
                <dd className="info-list__value">{user?.id}</dd>
              </div>
              <div className="info-list__row">
                <dt className="info-list__label">Storage</dt>
                <dd className="info-list__value">
                  MongoDB Atlas + Cloudinary
                </dd>
              </div>
            </dl>
          </article>
        </div>
      </div>
    </section>
  );
}
