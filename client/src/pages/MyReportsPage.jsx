import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
  PlusIcon,
  TrashIcon,
} from '../components/Icons.jsx';
import ItemCard from '../components/ItemCard.jsx';
import {
  deleteItemReport,
  fetchMyItems,
  updateItemStatus,
} from '../services/itemService.js';
import './Items.css';

export default function MyReportsPage() {
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const loadMyItems = useCallback(async (signal) => {
    setIsLoading(true);
    setError('');

    try {
      const result = await fetchMyItems(signal);
      if (result?.success && result.data) {
        setItems(result.data.items || []);
      }
    } catch (err) {
      if (signal?.aborted || err.cause?.code === 'ERR_CANCELED') {
        return;
      }
      setError(err.message || 'Could not load your reports.');
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadMyItems(controller.signal);
    return () => controller.abort();
  }, [loadMyItems]);

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'OPEN' ? 'RETURNED' : 'OPEN';
    setBusyId(item.id);
    setError('');
    setNotice('');

    try {
      const result = await updateItemStatus(item.id, nextStatus);
      if (result?.data?.item) {
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? result.data.item : row)),
        );
        setNotice(`"${item.title}" marked as ${nextStatus}.`);
      }
    } catch (err) {
      setError(err.message || 'Failed to update report status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item) => {
    setBusyId(item.id);
    setError('');
    setNotice('');

    try {
      await deleteItemReport(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setConfirmDeleteId(null);
      setNotice(`"${item.title}" was deleted.`);
    } catch (err) {
      setError(err.message || 'Failed to delete report.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="items-page">
      <div className="container">
        <header className="items-page__header">
          <div>
            <h1 className="items-page__title">My reports</h1>
            <p className="items-page__subtitle">
              Manage lost and found items you have reported, update their
              status, or remove completed listings.
            </p>
          </div>
          <div className="items-page__actions">
            <Button to="/report/lost" variant="outline" size="sm">
              <PlusIcon size={15} />
              Report lost
            </Button>
            <Button to="/report/found" variant="accent" size="sm">
              <PlusIcon size={15} />
              Report found
            </Button>
          </div>
        </header>

        {notice ? (
          <div className="notice notice--success" role="status">
            <div className="notice__content">
              <CheckCircleIcon />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              className="notice__dismiss"
              aria-label="Dismiss notification"
              onClick={() => setNotice('')}
            >
              <CloseIcon size={16} />
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="notice notice--error" role="alert">
            <div className="notice__content">
              <AlertCircleIcon />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => loadMyItems()}>
              Retry
            </Button>
          </div>
        ) : null}

        {isLoading ? (
          <div className="auth-loading" style={{ minHeight: '280px' }}>
            <span className="spinner spinner--dark" aria-hidden="true" />
            <span>Loading your reports...</span>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="You have not posted any reports yet"
            description="Create a lost or found item report to track its status here."
            actions={
              <>
                <Button to="/report/lost" variant="primary">
                  Report lost item
                </Button>
                <Button to="/report/found" variant="accent">
                  Report found item
                </Button>
              </>
            }
          />
        ) : (
          <div className="items-grid">
            {items.map((item) => {
              const isBusy = busyId === item.id;
              const isReturned = item.status === 'RETURNED';
              const isConfirming = confirmDeleteId === item.id;

              return (
                <ItemCard
                  key={item.id}
                  item={item}
                  footer={
                    isConfirming ? (
                      <div className="confirm-bar" style={{ width: '100%' }}>
                        <span>Delete report?</span>
                        <div className="confirm-bar__actions">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleDelete(item)}
                          >
                            {isBusy ? 'Deleting...' : 'Delete'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <Button
                          to={`/items/${item.id}`}
                          variant="ghost"
                          size="sm"
                        >
                          View
                        </Button>
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleToggleStatus(item)}
                          >
                            {isBusy
                              ? '...'
                              : isReturned
                                ? 'Reopen'
                                : 'Mark returned'}
                          </Button>
                          <Button
                            variant="danger-outline"
                            size="sm"
                            aria-label={`Delete ${item.title}`}
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(item.id)}
                          >
                            <TrashIcon size={14} />
                          </Button>
                        </div>
                      </>
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
