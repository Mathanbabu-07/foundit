import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Button from './Button.jsx';
import { BrandMark, CloseIcon, MenuIcon } from './Icons.jsx';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  const closeMenu = () => setMenuOpen(false);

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
              <Link to="/lost-items" className="navbar__link">
                Lost items
              </Link>
            </li>
            <li>
              <Link to="/found-items" className="navbar__link">
                Found items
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
          </ul>
        </nav>

        <div className="navbar__actions">
          {isAuthenticated ? (
            <Button to="/dashboard" variant="primary" size="sm">
              Open dashboard
            </Button>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">
                Log in
              </Button>
              <Button to="/register" variant="primary" size="sm">
                Create account
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="navbar__toggle"
          aria-expanded={menuOpen}
          aria-controls="public-mobile-nav"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      <div
        id="public-mobile-nav"
        className={`navbar__mobile-panel ${menuOpen ? 'navbar__mobile-panel--open' : ''}`}
      >
        <div className="container">
          <ul className="navbar__mobile-links">
            <li>
              <Link to="/lost-items" className="navbar__mobile-link" onClick={closeMenu}>
                Lost items
              </Link>
            </li>
            <li>
              <Link to="/found-items" className="navbar__mobile-link" onClick={closeMenu}>
                Found items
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
          </ul>
          <div className="navbar__mobile-actions">
            {isAuthenticated ? (
              <Button to="/dashboard" variant="primary" onClick={closeMenu}>
                Open dashboard
              </Button>
            ) : (
              <>
                <Button to="/login" variant="outline" onClick={closeMenu}>
                  Log in
                </Button>
                <Button to="/register" variant="primary" onClick={closeMenu}>
                  Create account
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
