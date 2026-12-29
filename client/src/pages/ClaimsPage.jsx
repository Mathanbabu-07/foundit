import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { AlertCircleIcon, ShieldIcon } from '../components/Icons.jsx';
import { formatItemDate } from '../constants/items.js';
import { fetchMyClaims } from '../services/claimService.js';
import './Items.css';

const STATUS_LABELS = {
  PENDING: 'Pending',
  PASSED: 'Passed',
  FAILED: 'Failed',
  LOCKED: 'Locked',
  MANUAL_REVIEW: 'Manual review',
};

export default function ClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const loadClaims = async () => {
      setIsLoading(true);
      setError('');

      try {
        const result = await fetchMyClaims(controller.signal);
        if (result?.success && result.data) {
          setClaims(result.data.claims || []);
        }
      } catch (err) {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(err.message || 'Unable to load your claims.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadClaims();
    return () => controller.abort();
  }, []);

  return (
    <section className="items-page">
      <div className="container">
        <header className="items-page__header">
          <div>
            <h1 className="items-page__title">Claims</h1>
            <p className="items-page__subtitle">
              Track ownership verification claims you initiated or received.
              Private details and pre-verification contact info stay hidden.
            </p>
          </div>
          <Button to="/matches" variant="primary" size="sm">
            View potential matches
          </Button>
        </header>

        {error ? (
          <div className="notice notice--error" role="alert">
            <div className="notice__content">
              <AlertCircleIcon />
              <span>{error}</span>
            </div>
          </div>
        ) : null}

        {isLoading ? (
          <div className="auth-loading" style={{ minHeight: '260px' }}>
            <span className="spinner spinner--dark" aria-hidden="true" />
            <span>Loading claims...</span>
          </div>
        ) : claims.length === 0 ? (
          <EmptyState
            icon={<ShieldIcon size={24} />}
            title="No claims yet"
            description="When you find a matching found item in Potential Matches, click Claim this item to start AI-assisted ownership verification."
            actions={
              <Button to="/matches" variant="primary">
                Browse potential matches
              </Button>
            }
          />
        ) : (
          <div className="claims-list">
            {claims.map((claim) => {
              const found = claim.foundItem;
              const isClaimant = claim.role === 'CLAIMANT';
              const canAnswer =
                isClaimant &&
                ['PENDING', 'FAILED'].includes(claim.verificationStatus) &&
                claim.attemptsRemaining > 0;

              return (
                <article key={claim.id} className="claim-row-card">
                  <div className="claim-row-card__media">
                    {found?.imageUrl ? (
                      <img
                        src={found.imageUrl}
                        alt={found.title}
                        className="item-card__img"
                      />
                    ) : null}
                  </div>

                  <div className="claim-row-card__body">
                    <div className="claim-row-card__badges">
                      <span
                        className={`claim-status claim-status--${claim.verificationStatus.toLowerCase()}`}
                      >
                        {STATUS_LABELS[claim.verificationStatus] ||
                          claim.verificationStatus}
                      </span>
                      <span className="ai-tag">
                        {isClaimant ? 'Your claim' : 'Incoming claim'}
                      </span>
                    </div>

                    <Link
                      to={`/claims/${claim.id}`}
                      className="item-card__title"
                    >
                      {found?.title || 'Found item'}
                    </Link>

                    <p className="claim-row-card__meta">
                      Attempts: {claim.attempts}/{claim.maxAttempts} · Created{' '}
                      {formatItemDate(claim.createdAt)}
                    </p>
                  </div>

                  <div className="claim-row-card__actions">
                    {canAnswer ? (
                      <Button
                        to={`/claims/${claim.id}/verify`}
                        variant="accent"
                        size="sm"
                      >
                        Answer question
                      </Button>
                    ) : null}
                    <Button
                      to={`/claims/${claim.id}`}
                      variant="outline"
                      size="sm"
                    >
                      View status
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
