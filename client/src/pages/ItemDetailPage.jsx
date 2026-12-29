import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AiAttributesPanel from '../components/AiAttributesPanel.jsx';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { LockIcon, TrashIcon } from '../components/Icons.jsx';
import MatchCard from '../components/MatchCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { SkeletonLine } from '../components/ui/Skeleton.jsx';
import { formatItemDate } from '../constants/items.js';
import { getItemStatusMeta } from '../constants/status.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  analyzeItemReport,
  deleteItemReport,
  fetchItemById,
  updateItemStatus,
} from '../services/itemService.js';
import {
  fetchMatches,
  regenerateItemEmbedding,
} from '../services/matchService.js';
import './Items.css';

export default function ItemDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAuthenticated } = useAuth();

  const [item, setItem] = useState(null);
  const [relatedMatches, setRelatedMatches] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefreshingMatches, setIsRefreshingMatches] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const loadItem = async () => {
      setIsLoading(true);
      setError('');

      try {
        const result = await fetchItemById(id, controller.signal);
        if (result?.success && result.data?.item) {
          setItem(result.data.item);
        } else {
          setError('This item report could not be found.');
        }
      } catch (err) {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(err.message || 'This item report could not be loaded.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadItem();
    return () => controller.abort();
  }, [id]);

  const isOwner = Boolean(
    isAuthenticated && user?.id && item?.createdBy?.id === user.id,
  );

  useEffect(() => {
    if (!isOwner || !item?.id) return undefined;
    const controller = new AbortController();

    fetchMatches({ limit: 20 }, controller.signal)
      .then((res) => {
        if (res?.success && res.data?.matches) {
          setRelatedMatches(
            res.data.matches.filter((m) => m.myItem?.id === item.id),
          );
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [isOwner, item?.id]);

  const handleToggleStatus = async () => {
    if (!item || isUpdating) return;
    const nextStatus = item.status === 'OPEN' ? 'RETURNED' : 'OPEN';
    setIsUpdating(true);

    try {
      const result = await updateItemStatus(item.id, nextStatus);
      if (result?.data?.item) {
        setItem(result.data.item);
        toast.success(
          nextStatus === 'RETURNED'
            ? 'Report marked as returned.'
            : 'Report reopened.',
        );
      }
    } catch (err) {
      toast.error(err.message || 'Could not update the report status.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAnalyze = async () => {
    if (!item || isAnalyzing) return;
    setIsAnalyzing(true);

    try {
      const result = await analyzeItemReport(item.id);
      if (result?.data?.item) {
        setItem(result.data.item);
        toast.success('Image analysis completed.');
      }
    } catch (err) {
      setItem((prev) =>
        prev ? { ...prev, aiAnalysisStatus: 'FAILED' } : prev,
      );
      toast.warning(
        err.message ||
          'AI analysis is temporarily unavailable. Your report is still saved.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRefreshMatches = async () => {
    if (!item || isRefreshingMatches) return;
    setIsRefreshingMatches(true);

    try {
      const result = await regenerateItemEmbedding(item.id);
      if (result?.data?.item) {
        setItem(result.data.item);
        const found = result.data.matchesFound || 0;
        if (found > 0) {
          toast.success(`Found ${found} new potential ${found === 1 ? 'match' : 'matches'}.`);
        } else {
          toast.info('Checked open reports. No new matches yet.');
        }
        const refreshed = await fetchMatches({ limit: 20 });
        if (refreshed?.success && refreshed.data?.matches) {
          setRelatedMatches(
            refreshed.data.matches.filter((m) => m.myItem?.id === item.id),
          );
        }
      }
    } catch (err) {
      toast.error(err.message || 'Could not check for matches right now.');
    } finally {
      setIsRefreshingMatches(false);
    }
  };

  const handleDelete = async () => {
    if (!item || isDeleting) return;
    setIsDeleting(true);

    try {
      await deleteItemReport(item.id);
      toast.success('Report deleted.');
      navigate('/activity?tab=reports', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not delete this report.');
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (isLoading) {
    return (
      <div className="page page--padded">
        <div className="detail-grid">
          <div className="skeleton skeleton-card__media" style={{ borderRadius: '16px' }} />
          <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <SkeletonLine width="30%" height="20px" />
            <SkeletonLine width="75%" height="28px" />
            <SkeletonLine width="100%" height="14px" />
            <SkeletonLine width="85%" height="14px" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="page page--padded">
        <EmptyState
          title="Report unavailable"
          description={error || 'This item report may have been removed.'}
          actions={
            <Button to="/items" variant="primary">
              Browse items
            </Button>
          }
        />
      </div>
    );
  }

  const isLost = item.kind === 'LOST';
  const isReturned = item.status === 'RETURNED';
  const statusMeta = getItemStatusMeta(item.status);
  const canDirectClaim = !isOwner && !isLost && item.status === 'OPEN';

  return (
    <div className="page page--padded">
      <Breadcrumbs
        items={[
          {
            label: isLost ? 'Lost Items' : 'Found Items',
            to: isLost ? '/lost-items' : '/found-items',
          },
          { label: item.title },
        ]}
      />

      <div className="detail-grid">
        <div className="detail-media">
          <img
            src={item.imageUrl}
            alt={item.title}
            className="detail-media__img"
          />
        </div>

        <article className="detail-panel">
          <div className="detail-panel__badges">
            <Badge tone={isLost ? 'blue' : 'teal'}>
              {isLost ? 'Lost item' : 'Found item'}
            </Badge>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </div>

          <h1 className="detail-panel__title">{item.title}</h1>
          <p className="detail-panel__description">{item.description}</p>

          <dl className="detail-meta">
            <div>
              <dt className="detail-meta__label">Category</dt>
              <dd className="detail-meta__value">{item.category}</dd>
            </div>
            <div>
              <dt className="detail-meta__label">
                {isLost ? 'Date lost' : 'Date found'}
              </dt>
              <dd className="detail-meta__value">
                {formatItemDate(item.reportedAt)}
              </dd>
            </div>
            <div>
              <dt className="detail-meta__label">
                {isLost ? 'Last seen location' : 'Found location'}
              </dt>
              <dd className="detail-meta__value">{item.location}</dd>
            </div>
            <div>
              <dt className="detail-meta__label">Reported by</dt>
              <dd className="detail-meta__value">
                {item.createdBy?.name || 'FoundIt member'}
              </dd>
            </div>
          </dl>

          {canDirectClaim ? (
            <div className="direct-claim-cta">
              <div>
                <h2 className="ai-panel__title">Is this your item?</h2>
                <p className="form-hint" style={{ marginTop: '0.15rem' }}>
                  Submit a claim directly — no prior lost report required. The
                  finder will review your details before sharing any contact info.
                </p>
              </div>
              <Button
                to={`/found-items/${item.id}/claim`}
                variant="secondary"
                size="lg"
              >
                Claim this item
              </Button>
            </div>
          ) : null}

          {!isLost ? (
            <div className="privacy-note">
              <LockIcon size={15} />
              <span>
                A private identifying detail and the finder&apos;s contact
                information are safely protected and never shown publicly.
              </span>
            </div>
          ) : null}

          <AiAttributesPanel
            item={item}
            isOwner={isOwner}
            isAnalyzing={isAnalyzing}
            onRetry={handleAnalyze}
          />

          {isOwner ? (
            <div className="detail-owner-actions">
              <Button
                variant={isReturned ? 'outline' : 'secondary'}
                onClick={handleToggleStatus}
                disabled={isUpdating}
              >
                {isUpdating
                  ? 'Updating...'
                  : isReturned
                    ? 'Reopen report'
                    : 'Mark as returned'}
              </Button>
              <Button
                variant="outline"
                onClick={handleRefreshMatches}
                disabled={isRefreshingMatches}
              >
                {isRefreshingMatches ? 'Checking...' : 'Check for matches'}
              </Button>
              <Button
                variant="danger-outline"
                onClick={() => setConfirmDelete(true)}
              >
                <TrashIcon size={15} />
                Delete
              </Button>
            </div>
          ) : null}
        </article>
      </div>

      {isOwner && relatedMatches.length > 0 ? (
        <section className="dashboard-section" style={{ marginTop: '2.5rem' }}>
          <div className="section-bar">
            <h2 className="section-bar__title">Potential matches for this report</h2>
            <Link to="/matches" className="section-bar__link">
              View all matches
            </Link>
          </div>
          <div className="items-grid">
            {relatedMatches.slice(0, 3).map((match) => (
              <MatchCard key={match.id} match={match} compact />
            ))}
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this report?"
        description="This permanently removes the report, its uploaded photograph, and any associated matches."
        confirmLabel="Delete report"
        destructive
        isBusy={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
