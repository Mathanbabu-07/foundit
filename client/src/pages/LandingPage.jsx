import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FeatureCard from '../components/FeatureCard.jsx';
import {
  CameraIcon,
  CheckCircleIcon,
  PinIcon,
  SearchIcon,
  ShieldIcon,
  SparkIcon,
} from '../components/Icons.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import StepCard from '../components/StepCard.jsx';
import { useApiStatus } from '../context/ApiStatusContext.jsx';
import './LandingPage.css';

const STEPS = [
  {
    stepNumber: 1,
    title: 'Report what happened',
    description:
      'Share the item description, photo, approximate location, and time window for either a lost or found item.',
  },
  {
    stepNumber: 2,
    title: 'Review AI-suggested matches',
    description:
      'FoundIt compares visual traits, text descriptions, places, and dates to surface the closest pairs automatically.',
  },
  {
    stepNumber: 3,
    title: 'Verify ownership and return',
    description:
      'Confirm unique details privately before coordinating a safe handoff and marking the item returned.',
  },
];

const FEATURES = [
  {
    icon: <SparkIcon />,
    title: 'Visual and text matching',
    description:
      'Built for Google Gemini integration so photos and plain-language descriptions work together to spot likely matches.',
  },
  {
    icon: <CameraIcon />,
    title: 'Photo-first reports',
    description:
      'Structured reports paired with Cloudinary image storage keep every listing crisp, searchable, and fast to load.',
  },
  {
    icon: <PinIcon />,
    title: 'Location and time context',
    description:
      'Narrow down matches by where an item was last seen and when it went missing instead of scrolling endless lists.',
  },
  {
    icon: <ShieldIcon />,
    title: 'Verification before handoff',
    description:
      'Protect personal items with owner checks and clear claim statuses before sharing pickup instructions.',
  },
];

export default function LandingPage() {
  const { status, message, error, checkConnection } = useApiStatus();

  return (
    <>
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__content">
            <h1 className="hero__title">Return lost items with less guesswork</h1>
            <p className="hero__subtitle">
              FoundIt pairs structured lost and found reports with AI-assisted
              matching so misplaced items get back to their owners quickly and
              safely.
            </p>
            <div className="hero__actions">
              <Button to="/lost" variant="primary" size="lg">
                <SearchIcon size={18} />
                Lost Item
              </Button>
              <Button to="/found" variant="accent" size="lg">
                <PinIcon size={18} />
                Found Item
              </Button>
            </div>
            <div className="hero__status-row">
              <StatusBadge />
            </div>
          </div>

          <aside
            className="match-preview"
            aria-label="Illustrative example of how FoundIt pairs lost and found reports"
          >
            <div className="match-preview__header">
              <span className="match-preview__title">Smart match workflow</span>
              <span className="match-preview__tag">Illustrative preview</span>
            </div>

            <div className="match-preview__stack">
              <div className="match-card">
                <div className="match-card__top">
                  <span className="match-card__kind match-card__kind--lost">
                    Lost report
                  </span>
                  <span className="match-card__meta">Main Library</span>
                </div>
                <p className="match-card__name">Navy canvas backpack</p>
                <p className="match-card__detail">
                  Silver buckle, small laptop sleeve, last seen near the east
                  reading room.
                </p>
              </div>

              <div className="match-connector">
                <span className="match-connector__label">
                  <CheckCircleIcon size={16} />
                  Strong attribute overlap
                </span>
                <span>4 matching cues</span>
              </div>

              <div className="match-card">
                <div className="match-card__top">
                  <span className="match-card__kind match-card__kind--found">
                    Found report
                  </span>
                  <span className="match-card__meta">Student Union desk</span>
                </div>
                <p className="match-card__name">Dark blue daypack</p>
                <p className="match-card__detail">
                  Turned in about 40 minutes later with metal clasp and padded
                  inner pocket.
                </p>
              </div>
            </div>

            <div className="match-signals">
              <span className="match-signal">Category: Backpack</span>
              <span className="match-signal">Color: Navy</span>
              <span className="match-signal">Nearby zone</span>
              <span className="match-signal">Same afternoon</span>
            </div>
          </aside>
        </div>
      </section>

      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section__header">
            <h2 className="section__title">How it works</h2>
            <p className="section__description">
              A straightforward three-step workflow designed to replace messy
              group chats and paper logbooks.
            </p>
          </div>

          <div className="steps-grid">
            {STEPS.map((step) => (
              <StepCard key={step.stepNumber} {...step} />
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="section section--subtle">
        <div className="container">
          <div className="section__header">
            <h2 className="section__title">Designed for real-world recovery</h2>
            <p className="section__description">
              Every part of FoundIt is structured around clean item data, visual
              clarity, and safe verification.
            </p>
          </div>

          <div className="features-grid">
            {FEATURES.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
        </div>
      </section>

      <section id="system-status" className="section">
        <div className="container">
          <div className="status-panel">
            <div className="status-panel__copy">
              <h2 className="status-panel__title">API health check</h2>
              <p className="status-panel__text">
                {status === 'connected'
                  ? `Connected to the Express backend: "${message}".`
                  : status === 'checking'
                    ? 'Contacting the backend health endpoint at /api/health.'
                    : 'Could not verify the backend health endpoint. Make sure the server is running on port 5000.'}
              </p>
              {status === 'disconnected' && error ? (
                <p className="status-panel__error">{error}</p>
              ) : null}
            </div>

            <div className="status-panel__controls">
              <StatusBadge showRetry={false} />
              <Button
                variant="outline"
                size="sm"
                onClick={checkConnection}
                disabled={status === 'checking'}
              >
                {status === 'checking' ? 'Checking...' : 'Check again'}
              </Button>
            </div>
          </div>

          <EmptyState
            title="No live listings yet"
            description="Phase 1 sets up the frontend, Express API, and health check. Lost and found submissions, image uploads, authentication, and Gemini matching will unlock in the next phase."
            actions={
              <>
                <Button to="/lost" variant="outline">
                  Preview lost item page
                </Button>
                <Button to="/found" variant="primary">
                  Preview found item page
                </Button>
              </>
            }
          />
        </div>
      </section>
    </>
  );
}
