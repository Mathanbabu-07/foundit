import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Button from './Button.jsx';
import Footer from './Footer.jsx';
import {
  ActivityIcon,
  BellIcon,
  BrandMark,
  CloseIcon,
  HomeIcon,
  LogOutIcon,
  MenuIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  SparkIcon,
  UserIcon,
} from './Icons.jsx';
import Navbar from './Navbar.jsx';
import NotificationBell from './NotificationBell.jsx';

const SIDEBAR_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: '/lost-items', label: 'Lost Items', icon: SearchIcon },
  { to: '/found-items', label: 'Found Items', icon: PinIcon },
  { to: '/matches', label: 'My Matches', icon: SparkIcon },
  { to: '/activity', label: 'My Activity', icon: ActivityIcon },
  { to: '/notifications', label: 'Notifications', icon: BellIcon, badge: true },
  { to: '/profile', label: 'Profile', icon: UserIcon },
];

const MOBILE_BOTTOM_NAV = [
  { to: '/dashboard', label: 'Home', icon: HomeIcon },
  { to: '/lost-items', label: 'Lost', icon: SearchIcon },
  { to: '/found-items', label: 'Found', icon: PinIcon },
  { to: '/matches', label: 'Matches', icon: SparkIcon },
  { to: '/activity', label: 'Activity', icon: ActivityIcon },
];

const PUBLIC_ONLY_PATHS = ['/', '/login', '/register'];

const isNavItemActive = (itemTo, pathname) => {
  if (itemTo === '/dashboard') return pathname === '/dashboard';
  if (itemTo === '/lost-items') return pathname === '/lost-items';
  if (itemTo === '/found-items') {
    return (
      pathname === '/found-items' ||
      pathname.startsWith('/found-items/') ||
      pathname === '/items' ||
      pathname.startsWith('/items/')
    );
  }
  if (itemTo === '/matches') {
    return pathname === '/matches' || pathname.startsWith('/matches/');
  }
  if (itemTo === '/activity') {
    return (
      pathname === '/activity' ||
      pathname === '/my-reports' ||
      pathname === '/claims' ||
      pathname.startsWith('/claims/')
    );
  }
  if (itemTo === '/notifications') return pathname === '/notifications';
  if (itemTo === '/profile') return pathname === '/profile';
  return pathname === itemTo;
};

export default function AppLayout({ children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const [reportMenuOpen, setReportMenuOpen] = useState(false);
  const [tabletMenuOpen, setTabletMenuOpen] = useState(false);

  const isPublicLayout =
    !isAuthenticated || PUBLIC_ONLY_PATHS.includes(pathname);

  if (isPublicLayout) {
    return (
      <div className="app-shell">
        <Navbar />
        <main className="app-main">{children}</main>
        <Footer />
      </div>
    );
  }

  const handleLogout = () => {
    setTabletMenuOpen(false);
    setReportMenuOpen(false);
    logout();
    toast.info('You have been logged out.');
    navigate('/login', { replace: true });
  };

  const userInitial = user?.name?.trim()?.[0]?.toUpperCase() || 'U';

  return (
    <div className="workspace">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Workspace navigation">
        <div className="sidebar__top">
          <div className="sidebar__brand-row">
            <Link to="/dashboard" className="brand sidebar__brand">
              <BrandMark />
              <span>FoundIt</span>
            </Link>
            <NotificationBell align="left" />
          </div>

          <div className="report-menu">
            <Button
              variant="primary"
              className="report-menu__trigger"
              aria-expanded={reportMenuOpen}
              aria-haspopup="menu"
              onClick={() => setReportMenuOpen((prev) => !prev)}
            >
              <PlusIcon size={16} />
              <span>Report item</span>
            </Button>

            {reportMenuOpen ? (
              <div
                className="report-menu__popover"
                role="menu"
                onMouseLeave={() => setReportMenuOpen(false)}
              >
                <Link
                  to="/report/lost"
                  className="report-menu__option"
                  role="menuitem"
                  onClick={() => setReportMenuOpen(false)}
                >
                  <SearchIcon size={16} />
                  <span>Report lost item</span>
                </Link>
                <Link
                  to="/report/found"
                  className="report-menu__option"
                  role="menuitem"
                  onClick={() => setReportMenuOpen(false)}
                >
                  <PinIcon size={16} />
                  <span>Report found item</span>
                </Link>
              </div>
            ) : null}
          </div>

          <nav aria-label="Primary sections">
            <ul className="sidebar__nav">
              {SIDEBAR_NAV.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item.to, pathname);
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      className={`sidebar__link ${active ? 'sidebar__link--active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                    >
                      <Icon size={18} />
                      <span className="sidebar__link-text">{item.label}</span>
                      {item.badge && unreadCount > 0 ? (
                        <span className="sidebar__badge">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      ) : null}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="sidebar__footer">
          <Link to="/profile" className="sidebar__user">
            <span className="avatar" aria-hidden="true">
              {userInitial}
            </span>
            <span className="sidebar__user-text">
              <span className="sidebar__user-name">{user?.name}</span>
              <span className="sidebar__user-email">{user?.email}</span>
            </span>
          </Link>
          <button
            type="button"
            className="sidebar__logout"
            onClick={handleLogout}
          >
            <LogOutIcon size={16} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Compact Top Bar */}
      <header className="workspace-topbar">
        <Link to="/dashboard" className="brand">
          <BrandMark />
          <span>FoundIt</span>
        </Link>

        <div className="workspace-topbar__actions">
          <NotificationBell align="right" />
          <Link
            to="/profile"
            className="avatar avatar--sm"
            aria-label="Profile"
          >
            {userInitial}
          </Link>
          <button
            type="button"
            className="workspace-topbar__menu-btn"
            aria-label={tabletMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={tabletMenuOpen}
            onClick={() => setTabletMenuOpen((prev) => !prev)}
          >
            {tabletMenuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>

        {tabletMenuOpen ? (
          <nav className="workspace-topbar__drawer" aria-label="Tablet navigation">
            <div className="drawer-report-row">
              <Button
                to="/report/lost"
                variant="outline"
                size="sm"
                onClick={() => setTabletMenuOpen(false)}
              >
                Report lost
              </Button>
              <Button
                to="/report/found"
                variant="secondary"
                size="sm"
                onClick={() => setTabletMenuOpen(false)}
              >
                Report found
              </Button>
            </div>
            {SIDEBAR_NAV.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(item.to, pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`sidebar__link ${active ? 'sidebar__link--active' : ''}`}
                  onClick={() => setTabletMenuOpen(false)}
                >
                  <Icon size={18} />
                  <span className="sidebar__link-text">{item.label}</span>
                  {item.badge && unreadCount > 0 ? (
                    <span className="sidebar__badge">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            <button
              type="button"
              className="sidebar__logout"
              onClick={handleLogout}
            >
              <LogOutIcon size={16} />
              <span>Log out</span>
            </button>
          </nav>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="workspace__main">
        <div className="workspace__content">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {MOBILE_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item.to, pathname);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`bottom-nav__item ${active ? 'bottom-nav__item--active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
