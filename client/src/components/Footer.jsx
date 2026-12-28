import { Link } from 'react-router-dom';
import { useApiStatus } from '../context/ApiStatusContext.jsx';
import { BrandMark } from './Icons.jsx';

export default function Footer() {
  const { status } = useApiStatus();

  const statusText =
    status === 'connected'
      ? 'Connected'
      : status === 'checking'
        ? 'Checking connection'
        : 'Disconnected';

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
              An AI-powered lost and found platform designed to help campuses,
              offices, and communities return misplaced items faster.
            </p>
          </div>

          <div>
            <h3 className="footer__heading">Platform</h3>
            <ul className="footer__list">
              <li>
                <a href="/#how-it-works">How it works</a>
              </li>
              <li>
                <a href="/#features">Features</a>
              </li>
              <li>
                <Link to="/items">Browse items</Link>
              </li>
              <li>
                <Link to="/report/lost">Report a lost item</Link>
              </li>
              <li>
                <Link to="/report/found">Report a found item</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer__heading">Environment</h3>
            <ul className="footer__list">
              <li>Phase 3: Item reporting</li>
              <li>API status: {statusText}</li>
              <li>React + Vite / Express</li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} FoundIt. Phase 3 reporting active.</span>
          <span>Gemini AI matching and claim verification activate in later phases.</span>
        </div>
      </div>
    </footer>
  );
}
