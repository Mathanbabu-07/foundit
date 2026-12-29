import { Link } from 'react-router-dom';
import { BrandMark } from './Icons.jsx';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Link to="/" className="brand brand--inverse">
              <BrandMark />
              <span>FoundIt</span>
            </Link>
            <p className="footer__tagline">
              A calm, trustworthy lost and found platform designed to help
              campuses, workplaces, and communities return misplaced items.
            </p>
          </div>

          <div>
            <h3 className="footer__heading">Explore</h3>
            <ul className="footer__list">
              <li>
                <Link to="/items">Browse items</Link>
              </li>
              <li>
                <a href="/#how-it-works">How it works</a>
              </li>
              <li>
                <a href="/#features">Features</a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer__heading">Report</h3>
            <ul className="footer__list">
              <li>
                <Link to="/report/lost">Report a lost item</Link>
              </li>
              <li>
                <Link to="/report/found">Report a found item</Link>
              </li>
              <li>
                <Link to="/login">Sign in</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} FoundIt</span>
          <span>Private details stay encrypted and hidden from public listings.</span>
        </div>
      </div>
    </footer>
  );
}
