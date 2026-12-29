import { useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import { LogOutIcon, MailIcon, ShieldIcon, UserIcon } from '../components/Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import './Items.css';

const formatMemberSince = (isoDate) => {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const initial = user?.name?.trim()?.[0]?.toUpperCase() || 'U';

  const handleLogout = () => {
    logout();
    toast.info('You have been logged out.');
    navigate('/login', { replace: true });
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">Profile</h1>
          <p className="page-header__subtitle">
            Review your account details and session preferences.
          </p>
        </div>
      </header>

      <div className="profile-layout">
        <article className="surface-card profile-card">
          <div className="profile-card__header">
            <span className="avatar avatar--lg" aria-hidden="true">
              {initial}
            </span>
            <div>
              <h2 className="profile-card__name">{user?.name}</h2>
              <p className="profile-card__email">{user?.email}</p>
            </div>
          </div>

          <dl className="profile-details">
            <div className="profile-details__row">
              <dt className="detail-meta__label">
                <UserIcon size={14} /> Full name
              </dt>
              <dd className="detail-meta__value">{user?.name || '—'}</dd>
            </div>
            <div className="profile-details__row">
              <dt className="detail-meta__label">
                <MailIcon size={14} /> Email address
              </dt>
              <dd className="detail-meta__value">{user?.email || '—'}</dd>
            </div>
            <div className="profile-details__row">
              <dt className="detail-meta__label">
                <ShieldIcon size={14} /> Account created
              </dt>
              <dd className="detail-meta__value">
                {formatMemberSince(user?.createdAt)}
              </dd>
            </div>
          </dl>

          <div className="profile-card__actions">
            <Button variant="outline" onClick={handleLogout}>
              <LogOutIcon size={16} />
              Log out
            </Button>
          </div>
        </article>
      </div>
    </div>
  );
}
