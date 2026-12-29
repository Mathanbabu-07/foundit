import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  CalendarIcon,
  LockIcon,
  PinIcon,
  SparkIcon,
} from '../components/Icons.jsx';
import {
  getFriendlyMatchLabel,
  getMatchStatusMeta,
} from '../components/MatchCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { SkeletonLine } from '../components/ui/Skeleton.jsx';
import { formatItemDate } from '../constants/items.js';
import { useToast } from '../context/ToastContext.jsx';
import { createClaim } from '../services/claimService.js';
import { fetchMatchById, updateMatchStatus } from '../services/matchService.js';
import './Items.css';

export default function MatchDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [match, setMatch] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const loadMatch = async () => {
      setIsLoading(true);
      setError('');

      try {
        const result = await fetchMatchById(id, controller.signal);
        if (result?.success && result.data?.match) {
          setMatch(result.data.match);
        } else {
          setError('This match could not be found.');
        }
      } catch (err) {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(err.message || 'Could not load this match.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadMatch();
    return () => controller.abort();
  }, [id]);

  const handleStatusChange = async (nextStatus) => {
    if (!match || isUpdating) return;
    setIsUpdating(true);

    try {
      const result = await updateMatchStatus(match.id, nextStatus);
      if (result?.data?.match) {
        setMatch(result.data.match);
        const labels = {
          ACCEPTED: 'Match accepted.',
          CLOSED: 'Match marked as reviewed.',
          REJECTED: 'Match dismissed.',
          CANDIDATE: 'Match moved back to new.',
        };
        toast.success(labels[nextStatus] || 'Match updated.');
      }
    } catch (err) {
      toast.error(err.message || 'Could not update this match.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleStartClaim = async () => {
    if (!match || isClaiming) return;
    if (matched?.id) {
      navigate(
        `/found-items/${matched.id}/claim?matchId=${match.id}&lostItemId=${mine?.id || ''}`,
      );
      return;
    }
    setIsClaiming(true);

    try {
      const result = await createClaim(match.id);
      const claimId = result?.data?.claim?.id;
      toast.success('Claim submitted for finder review.');
      navigate(claimId ? `/claims/${claimId}` : '/activity?tab=claims');
    } catch (err) {
      if (err.status === 409 && err.details?.claimId) {
        toast.info('Opening your existing claim for this item.');
        navigate(`/claims/${err.details.claimId}`);
        return;
      }
      toast.error(err.message || 'Could not start a claim right now.');
    } finally {
      setIsClaiming(false);
    }
  };

  if (isLoading) {
    return (
      <div className="page">
        <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <SkeletonLine width="35%" height="22px" />
          <SkeletonLine width="70%" height="14px" />
          <div className="compare-grid">
            <div className="skeleton skeleton-card__media" style={{ borderRadius: '12px' }} />
            <div className="skeleton skeleton-card__media" style={{ borderRadius: '12px' }} />
          </div>
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="page">
        <EmptyState
          title="Match unavailable"
          description={error || 'This match could not be found.'}
          actions={
            <Button to="/matches" variant="primary">
              Back to My Matches
            </Button>
          }
        />
      </div>
    );
  }

  const mine = match.myItem;
  const matched = match.matchedItem;
  const confidence = getFriendlyMatchLabel(match.similarityScore ?? 0);
  const statusMeta = getMatchStatusMeta(match.status);
  const matchPercent = Math.round(
    Math.max(0, Math.min(1, Number(match.similarityScore ?? 0))) * 100,
  );
  const canClaim =
    match.role === 'LOST_OWNER' &&
    ['CANDIDATE', 'ACCEPTED'].includes(match.status) &&
    matched?.status === 'OPEN';

  return (
    <div className="page">
      <Breadcrumbs
        items={[
          { label: 'My Matches', to: '/matches' },
          { label: matched?.title || 'Match details' },
        ]}
      />

      <header className="page-header">
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.5rem' }}>
            <Badge tone={confidence.tone}>{confidence.label}</Badge>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <span className="match-indicator">{matchPercent}/100 similarity</span>
          </div>
          <h1 className="page-header__title">Side-by-side comparison</h1>
          <p className="page-header__subtitle">
            These reports share similar item descriptions and visual
            characteristics. Similarity is not proof of ownership.
          </p>
        </div>

        <div className="page-header__actions">
          {canClaim ? (
            <Button
              variant="secondary"
              disabled={isClaiming || isUpdating}
              onClick={handleStartClaim}
            >
              {isClaiming ? 'Starting claim...' : 'Claim this item'}
            </Button>
          ) : null}
        </div>
      </header>

      <div className="compare-grid">
        {[
          { label: 'Your report', item: mine },
          { label: 'Matched report', item: matched },
        ].map(({ label, item }) =>
          item ? (
            <article key={label} className="compare-card">
              <div className="compare-card__media">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="item-card__img"
                />
              </div>
              <div className="compare-card__body">
                <div className="item-card__top-row">
                  <span className="compare-card__role">{label}</span>
                  <Badge tone={item.kind === 'LOST' ? 'blue' : 'teal'}>
                    {item.kind === 'LOST' ? 'Lost' : 'Found'}
                  </Badge>
                </div>
                <h2 className="compare-card__title">{item.title}</h2>
                <p className="compare-card__desc">{item.description}</p>
                <div className="item-card__meta">
                  <div className="item-card__meta-row">
                    <PinIcon size={14} />
                    <span>{item.location}</span>
                  </div>
                  <div className="item-card__meta-row">
                    <CalendarIcon size={14} />
                    <span>{formatItemDate(item.reportedAt)}</span>
                  </div>
                </div>
                <Link to={`/items/${item.id}`} className="item-card__cta" style={{ marginTop: '0.35rem' }}>
                  Open full report
                </Link>
              </div>
            </article>
          ) : null,
        )}
      </div>

      <section className="surface-card match-action-panel">
        <div className="match-action-panel__info">
          <SparkIcon size={18} />
          <div>
            <h2 className="match-action-panel__title">Next steps</h2>
            <p className="match-action-panel__body">
              {canClaim
                ? 'If this looks like your item, start a claim to answer a private verification question before contact details are shared.'
                : 'Review both photographs carefully. Accepting a match keeps your item open until handover is confirmed manually.'}
            </p>
          </div>
        </div>

        <div className="match-action-panel__buttons">
          {match.status === 'CANDIDATE' ? (
            <>
              <Button
                variant="primary"
                size="sm"
                disabled={isUpdating}
                onClick={() => handleStatusChange('ACCEPTED')}
              >
                Accept match
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isUpdating}
                onClick={() => handleStatusChange('CLOSED')}
              >
                Mark reviewed
              </Button>
              <Button
                variant="danger-outline"
                size="sm"
                disabled={isUpdating}
                onClick={() => handleStatusChange('REJECTED')}
              >
                Not a match
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={isUpdating}
              onClick={() => handleStatusChange('CANDIDATE')}
            >
              Move back to new
            </Button>
          )}
        </div>
      </section>

      <div className="privacy-note" style={{ marginTop: '1rem' }}>
        <LockIcon size={15} />
        <span>
          Contact details and private identifying details stay hidden until
          ownership verification passes.
        </span>
      </div>
    </div>
  );
}
