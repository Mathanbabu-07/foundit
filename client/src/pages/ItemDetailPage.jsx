import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import AiAttributesPanel from '../components/AiAttributesPanel.jsx';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  CloseIcon,
  LockIcon,
  TrashIcon,
} from '../components/Icons.jsx';
import { formatItemDate } from '../constants/items.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  analyzeItemReport,
  deleteItemReport,
  fetchItemById,
  updateItemStatus,
} from '../services/itemService.js';
import './Items.css';

export default function ItemDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [item, setItem] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [actionError, setActionError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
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
          setError('Item report not found.');
        }
      } catch (err) {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(err.message || 'Could not load this item report.');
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

  const handleToggleStatus = async () => {
    if (!item) return;
    const nextStatus = item.status === 'OPEN' ? 'RETURNED' : 'OPEN';
    setIsUpdating(true);
    setActionError('');
    setNotice('');

    try {
      const result = await updateItemStatus(item.id, nextStatus);
      if (result?.data?.item) {
        setItem(result.data.item);
        setNotice(`Report marked as ${nextStatus}.`);
      }
    } catch (err) {
      setActionError(err.message || 'Failed to update report status.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAnalyze = async () => {
    if (!item || isAnalyzing) return;
    setIsAnalyzing(true);
    setAnalysisError('');
    setNotice('');

    try {
      const result = await analyzeItemReport(item.id);
      if (result?.data?.item) {
        setItem(result.data.item);
        setNotice('AI image analysis updated successfully.');
      }
    } catch (err) {
      setAnalysisError(
        err.message || 'AI image analysis failed. Please try again later.',
      );
      setItem((prev) =>
        prev ? { ...prev, aiAnalysisStatus: 'FAILED' } : prev,
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    setIsDeleting(true);
    setActionError('');

    try {
      await deleteItemReport(item.id);
      navigate('/my-reports', {
        replace: true,
        state: { notice: 'Item report deleted.' },
      });
    } catch (err) {
      setActionError(err.message || 'Failed to delete item report.');
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (isLoading) {
    return (
      <section className="items-page">
        <div className="container">
          <div className="auth-loading" style={{ minHeight: '320px' }}>
            <span className="spinner spinner--dark" aria-hidden="true" />
            <span>Loading item details...</span>
          </div>
        </div>
      </section>
    );
  }

  if (error || !item) {
    return (
      <section className="items-page">
        <div className="container">
          <EmptyState
            title="Report unavailable"
            description={error || 'This item report may have been deleted.'}
            actions={
              <Button to="/items" variant="primary">
                Back to all reports
              </Button>
            }
          />
        </div>
      </section>
    );
  }

  const isLost = item.kind === 'LOST';
  const isReturned = item.status === 'RETURNED';

  return (
    <section className="items-page">
      <div className="container">
        <Link to="/items" className="report-back">
          <ArrowLeftIcon />
          Back to all reports
        </Link>

        {notice ? (
          <div className="notice notice--success" role="status">
            <div className="notice__content">
              <CheckCircleIcon />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              className="notice__dismiss"
              aria-label="Dismiss message"
              onClick={() => setNotice('')}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        ) : null}

        {actionError ? (
          <div className="notice notice--error" role="alert">
            <div className="notice__content">
              <AlertCircleIcon />
              <span>{actionError}</span>
            </div>
          </div>
        ) : null}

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
              <span
                className={`item-badge ${isLost ? 'item-badge--lost' : 'item-badge--found'}`}
              >
                {isLost ? 'Lost' : 'Found'}
              </span>
              <span
                className={`item-badge ${isReturned ? 'item-badge--returned' : 'item-badge--open'}`}
              >
                {isReturned ? 'Returned' : 'Open'}
              </span>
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

            <AiAttributesPanel
              item={item}
              isOwner={isOwner}
              isAnalyzing={isAnalyzing}
              analysisError={analysisError}
              onRetry={handleAnalyze}
            />

            {!isLost ? (
              <div className="secret-box">
                <div className="secret-box__heading">
                  <LockIcon size={15} />
                  <span>Private detail protected</span>
                </div>
                <span className="form-hint">
                  The finder saved an encrypted identifying detail for future
                  ownership verification. It is never displayed publicly.
                </span>
              </div>
            ) : null}

            {isOwner ? (
              <>
                {confirmDelete ? (
                  <div className="confirm-bar" role="alert">
                    <span>Delete this report and its uploaded image permanently?</span>
                    <div className="confirm-bar__actions">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isDeleting}
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isDeleting}
                        onClick={handleDelete}
                      >
                        {isDeleting ? 'Deleting...' : 'Confirm delete'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="detail-owner-actions">
                    <Button
                      variant={isReturned ? 'outline' : 'accent'}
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
                      variant="danger-outline"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <TrashIcon size={15} />
                      Delete report
                    </Button>
                  </div>
                )}
              </>
            ) : null}
          </article>
        </div>
      </div>
    </section>
  );
}
