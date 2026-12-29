import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  PlusIcon,
  SearchIcon,
  ShieldIcon,
  TrashIcon,
} from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import { SkeletonCardGrid } from '../components/ui/Skeleton.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import { formatItemDate } from '../constants/items.js';
import { getClaimStatusMeta } from '../constants/status.js';
import { useToast } from '../context/ToastContext.jsx';
import { fetchMyClaims } from '../services/claimService.js';
import {
  deleteItemReport,
  fetchMyItems,
  updateItemStatus,
} from '../services/itemService.js';
import './Items.css';

const CLAIM_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'UNDER_REVIEW', label: 'Under review' },
  { key: 'QUESTION_PENDING', label: 'Question ready' },
  { key: 'ANSWER_SUBMITTED', label: 'Answer sent' },
  { key: 'FINAL_APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Declined' },
  { key: 'RETURNED', label: 'Returned' },
];

export default function ActivityPage({ defaultTab = 'reports' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'claims' || tabParam === 'reports' ? tabParam : defaultTab;

  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [claimFilter, setClaimFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadActivity = useCallback(async (signal) => {
    setIsLoading(true);
    setError('');

    try {
      const [reportsRes, claimsRes] = await Promise.all([
        fetchMyItems(signal),
        fetchMyClaims(signal),
      ]);

      if (reportsRes?.success && reportsRes.data) {
        setReports(reportsRes.data.items || []);
      }
      if (claimsRes?.success && claimsRes.data) {
        setClaims(claimsRes.data.claims || []);
      }
    } catch (err) {
      if (signal?.aborted || err.cause?.code === 'ERR_CANCELED') {
        return;
      }
      setError(
        err.message ||
          'Some services are temporarily unavailable. Please try again later.',
      );
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadActivity(controller.signal);
    return () => controller.abort();
  }, [loadActivity]);

  const setActiveTab = (nextTab) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'OPEN' ? 'RETURNED' : 'OPEN';
    setBusyId(item.id);

    try {
      const result = await updateItemStatus(item.id, nextStatus);
      if (result?.data?.item) {
        setReports((prev) =>
          prev.map((row) => (row.id === item.id ? result.data.item : row)),
        );
        toast.success(
          nextStatus === 'RETURNED'
            ? `"${item.title}" marked as returned.`
            : `"${item.title}" reopened.`,
        );
      }
    } catch (err) {
      toast.error(err.message || 'Could not update report status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);

    try {
      await deleteItemReport(deleteTarget.id);
      setReports((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      toast.success(`"${deleteTarget.title}" deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete this report.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredClaims =
    claimFilter === 'ALL'
      ? claims
      : claims.filter((c) => {
          if (claimFilter === 'ANSWER_SUBMITTED') {
            return (
              c.claimStatus === 'ANSWER_SUBMITTED' ||
              c.claimStatus === 'MANUAL_REVIEW'
            );
          }
          return c.claimStatus === claimFilter;
        });

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="page-header__title">My activity</h1>
          <p className="page-header__subtitle">
            Manage the items you reported and follow your submitted or incoming
            claims.
          </p>
        </div>

        <div className="page-header__actions">
          <Button to="/report/lost" variant="outline" size="sm">
            <PlusIcon size={15} />
            Report lost
          </Button>
          <Button to="/report/found" variant="secondary" size="sm">
            <PlusIcon size={15} />
            Report found
          </Button>
        </div>
      </header>

      <Tabs
        ariaLabel="Activity sections"
        activeKey={activeTab}
        onChange={setActiveTab}
        tabs={[
          { key: 'reports', label: 'My Reports', count: reports.length },
          { key: 'claims', label: 'My Claims', count: claims.length },
        ]}
      />

      {error ? (
        <ErrorState
          title="Could not load your activity"
          message={error}
          onRetry={() => loadActivity()}
        />
      ) : isLoading ? (
        <SkeletonCardGrid count={3} />
      ) : activeTab === 'reports' ? (
        reports.length === 0 ? (
          <EmptyState
            icon={<SearchIcon size={22} />}
            title="No reports yet"
            description="Post a lost or found item report to track its status here."
            actions={
              <>
                <Button to="/report/lost" variant="primary">
                  Report lost item
                </Button>
                <Button to="/report/found" variant="secondary">
                  Report found item
                </Button>
              </>
            }
          />
        ) : (
          <div className="items-grid">
            {reports.map((item) => {
              const isBusy = busyId === item.id;
              const isReturned = item.status === 'RETURNED';
              return (
                <ItemCard
                  key={item.id}
                  item={item}
                  footer={
                    <div className="card-action-row">
                      <Link to={`/items/${item.id}`} className="item-card__cta">
                        View
                      </Link>
                      <div className="card-action-row__right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleToggleStatus(item)}
                        >
                          {isBusy
                            ? 'Saving...'
                            : isReturned
                              ? 'Reopen'
                              : 'Mark returned'}
                        </Button>
                        <Button
                          variant="danger-outline"
                          size="sm"
                          aria-label={`Delete ${item.title}`}
                          disabled={isBusy}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <TrashIcon size={14} />
                        </Button>
                      </div>
                    </div>
                  }
                />
              );
            })}
          </div>
        )
      ) : claims.length === 0 ? (
        <EmptyState
          icon={<ShieldIcon size={22} />}
          title="No claims yet"
          description="Browse Found Items to claim a missing belonging directly, or check My Matches for recommendations."
          actions={
            <>
              <Button to="/found-items" variant="secondary">
                Browse found items
              </Button>
              <Button to="/matches" variant="outline">
                My Matches
              </Button>
            </>
          }
        />
      ) : (
        <>
          <div className="pill-filter-row" role="tablist" aria-label="Filter claims">
            {CLAIM_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={`pill-filter ${claimFilter === f.key ? 'pill-filter--active' : ''}`}
                onClick={() => setClaimFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredClaims.length === 0 ? (
            <EmptyState
              icon={<ShieldIcon size={22} />}
              title="No claims in this category"
              description="Try switching back to All to see all of your claims."
              actions={
                <Button variant="outline" size="sm" onClick={() => setClaimFilter('ALL')}>
                  Show all claims
                </Button>
              }
            />
          ) : (
            <div className="claims-list">
              {filteredClaims.map((claim) => {
                const meta = getClaimStatusMeta(claim.claimStatus);
                const found = claim.foundItem;
                const isClaimant = claim.role === 'CLAIMANT';
                const canAnswer =
                  isClaimant && claim.claimStatus === 'QUESTION_PENDING';
                const needsFinderAction =
                  !isClaimant &&
                  ['UNDER_REVIEW', 'ANSWER_SUBMITTED', 'MANUAL_REVIEW'].includes(
                    claim.claimStatus,
                  );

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
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <Badge tone="neutral">
                          {isClaimant ? 'Your claim' : 'Incoming claim'}
                        </Badge>
                      </div>
                      <Link
                        to={`/claims/${claim.id}`}
                        className="item-card__title"
                      >
                        {found?.title || claim.claimedItemName || 'Found item claim'}
                      </Link>
                      <p className="claim-row-card__meta">
                        {isClaimant
                          ? `Submitted ${formatItemDate(claim.createdAt)}`
                          : `From ${claim.claimantName || 'member'} · ${formatItemDate(claim.createdAt)}`}
                      </p>
                    </div>

                    <div className="claim-row-card__actions">
                      {canAnswer ? (
                        <Button
                          to={`/claims/${claim.id}/verify`}
                          variant="secondary"
                          size="sm"
                        >
                          Answer question
                        </Button>
                      ) : null}
                      {needsFinderAction ? (
                        <Button
                          to={`/claims/${claim.id}`}
                          variant="secondary"
                          size="sm"
                        >
                          Review claim
                        </Button>
                      ) : (
                        <Button
                          to={`/claims/${claim.id}`}
                          variant="outline"
                          size="sm"
                        >
                          View claim
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this report?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" and its uploaded photograph will be permanently removed.`
            : ''
        }
        confirmLabel="Delete report"
        destructive
        isBusy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
