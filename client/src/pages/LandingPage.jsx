import Button from '../components/Button.jsx';
import FeatureCard from '../components/FeatureCard.jsx';
import {
  CameraIcon,
  CheckCircleIcon,
  PinIcon,
  SearchIcon,
  ShieldIcon,
  SparkIcon,
} from '../components/Icons.jsx';
import StepCard from '../components/StepCard.jsx';
import './LandingPage.css';

const STEPS = [
  {
    stepNumber: 1,
    title: 'Post a clear report',
    description:
      'Add a photo, short description, location, and date for an item you lost or found.',
  },
  {
    stepNumber: 2,
    title: 'Review suggested matches',
    description:
      'FoundIt compares descriptions, visual features, and categories to highlight similar reports.',
  },
  {
    stepNumber: 3,
    title: 'Verify and return safely',
    description:
      'Confirm one private detail before contact information is shared to arrange pickup.',
  },
];

const FEATURES = [
  {
    icon: <SparkIcon />,
    title: 'Smart match suggestions',
    description:
      'Automatically surfaces lost and found reports that share similar colors, features, and descriptions.',
  },
  {
    icon: <CameraIcon />,
    title: 'Guided photo descriptions',
    description:
      'Item photographs are reviewed automatically to fill in helpful visual traits like category and color.',
  },
  {
    icon: <PinIcon />,
    title: 'Search by place and type',
    description:
      'Filter open reports by category, status, title, or location without scrolling through noisy feeds.',
  },
  {
    icon: <ShieldIcon />,
    title: 'Private ownership checks',
    description:
      'One private detail stays hidden from public listings and protects contact details until verified.',
  },
];

export default function LandingPage() {
  return (
    <>
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__content">
            <h1 className="hero__title">Return lost items with less guesswork</h1>
            <p className="hero__subtitle">
              Post a lost or found report in seconds. FoundIt organizes visual
              details, highlights likely matches, and keeps contact details
              private until ownership is verified.
            </p>
            <div className="hero__actions">
              <Button to="/report/lost" variant="primary" size="lg">
                <SearchIcon size={18} />
                Report lost item
              </Button>
              <Button to="/report/found" variant="secondary" size="lg">
                <PinIcon size={18} />
                Report found item
              </Button>
            </div>
            <div className="hero__actions-meta">
              <Button to="/items" variant="ghost" size="sm">
                Browse open reports
              </Button>
            </div>
          </div>

          <aside
            className="match-preview"
            aria-label="Example showing how FoundIt compares a lost report and a found report"
          >
            <div className="match-preview__header">
              <span className="match-preview__title">Potential match example</span>
              <span className="match-preview__tag">Preview</span>
            </div>

            <div className="match-preview__stack">
              <div className="match-card">
                <div className="match-card__top">
                  <span className="match-card__kind match-card__kind--lost">
                    Lost
                  </span>
                  <span className="match-card__meta">Main Library</span>
                </div>
                <p className="match-card__name">Navy canvas backpack</p>
                <p className="match-card__detail">
                  Metal clasp, laptop sleeve, last seen near the east reading
                  room.
                </p>
              </div>

              <div className="match-connector">
                <span className="match-connector__label">
                  <CheckCircleIcon size={16} />
                  Strong potential match
                </span>
                <span>Similar details</span>
              </div>

              <div className="match-card">
                <div className="match-card__top">
                  <span className="match-card__kind match-card__kind--found">
                    Found
                  </span>
                  <span className="match-card__meta">Student Union desk</span>
                </div>
                <p className="match-card__name">Dark blue daypack</p>
                <p className="match-card__detail">
                  Turned in the same afternoon with metal buckle and padded
                  inner sleeve.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section__header">
            <h2 className="section__title">How it works</h2>
            <p className="section__description">
              Three simple steps to replace scattered group chats and paper
              logbooks.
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
            <h2 className="section__title">Built for trustworthy recovery</h2>
            <p className="section__description">
              Clear reports, thoughtful privacy, and simple verification before
              anyone shares contact details.
            </p>
          </div>

          <div className="features-grid">
            {FEATURES.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2 className="cta-band__title">Looking for something?</h2>
              <p className="cta-band__body">
                Browse open reports or create an account to post a lost or found
                item.
              </p>
            </div>
            <div className="cta-band__actions">
              <Button to="/items" variant="outline" size="lg">
                Browse items
              </Button>
              <Button to="/register" variant="primary" size="lg">
                Create account
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
