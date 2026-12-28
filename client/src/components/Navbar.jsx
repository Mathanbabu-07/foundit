import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Button from './Button.jsx';
import {
  BrandMark,
  CloseIcon,
  LogOutIcon,
  MenuIcon,
  UserIcon,
} from './Icons.jsx';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    closeMenu();
    logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link to="/" className="brand" onClick={closeMenu}>
          <BrandMark />
          <span>FoundIt</span>
        </Link>

        <nav aria-label="Primary navigation">
          <ul className="navbar__links">
            <li>
              <Link to="/items" className="navbar__link">
                Browse items
              </Link>
            </li>
            <li>
              <a href="/#how-it-works" className="navbar__link">
                How it works
              </a>
            </li>
            <li>
              <a href="/#features" className="navbar__link">
                Features
              </a>
            </li>
            {isAuthenticated ? (
              <>
                <li>
                  <Link to="/my-reports" className="navbar__link">
                    My reports
                  </Link>
                </li>
                <li>
                  <Link to="/dashboard" className="navbar__link">
                    Dashboard
                  </Link>
                </li>
              </>
            ) : null}
          </ul>
        </nav>

        <div className="navbar__actions">
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" className="navbar__user">
                <UserIcon size={16} />
                <span>{user?.name}</span>
              </Link>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOutIcon size={15} />
                Log out
              </Button>
            </>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">
                Log in
              </Button>
              <Button to="/register" variant="primary" size="sm">
                Sign up
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="navbar__toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      <div
        id="mobile-navigation"
        className={`navbar__mobile-panel ${menuOpen ? 'navbar__mobile-panel--open' : ''}`}
      >
        <div className="container">
          <ul className="navbar__mobile-links">
            <li>
              <Link to="/items" className="navbar__mobile-link" onClick={closeMenu}>
                Browse items
              </Link>
            </li>
            <li>
              <a href="/#how-it-works" className="navbar__mobile-link" onClick={closeMenu}>
                How it works
              </a>
            </li>
            <li>
              <a href="/#features" className="navbar__mobile-link" onClick={closeMenu}>
                Features
              </a>
            </li>
            {isAuthenticated ? (
              <>
                <li>
                  <Link to="/my-reports" className="navbar__mobile-link" onClick={closeMenu}>
                    My reports
                  </Link>
                </li>
                <li>
                  <Link to="/dashboard" className="navbar__mobile-link" onClick={closeMenu}>
                    Dashboard ({user?.name})
                  </Link>
                </li>
              </>
            ) : null}
          </ul>
          <div className="navbar__mobile-actions">
            {isAuthenticated ? (
              <>
                <Button to="/dashboard" variant="outline" onClick={closeMenu}>
                  Dashboard
                </Button>
                <Button variant="primary" onClick={handleLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Button to="/login" variant="outline" onClick={closeMenu}>
                  Log in
                </Button>
                <Button to="/register" variant="primary" onClick={closeMenu}>
                  Sign up
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
