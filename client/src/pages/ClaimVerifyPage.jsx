import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '../components/Button.jsx';
import ClaimStepper from '../components/ClaimStepper.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { AlertCircleIcon, LockIcon, ShieldIcon } from '../components/Icons.jsx';
import Badge from '../components/ui/Badge.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { SkeletonLine } from '../components/ui/Skeleton.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  fetchClaimById,
  submitClaimAnswer,
} from '../services/claimService.js';
import './Items.css';

export default function ClaimVerifyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [claim, setClaim] = useState(null);
  const [answer, setAnswer] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchClaimById(id, controller.signal)
      .then((result) => {
        if (result?.success && result.data?.claim) {
          setClaim(result.data.claim);
          setCooldown(result.data.claim.cooldownSecondsRemaining || 0);
        } else {
          setError('This claim could not be found.');
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(err.message || 'Could not load this claim.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || cooldown > 0) return;

    const trimmed = answer.trim();
    if (trimmed.length < 2) {
      setError('Enter a specific answer before submitting.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const result = await submitClaimAnswer(id, trimmed);
      toast.success(
        'Answer submitted! The finder will review it and make the final decision.',
      );
      const updatedId = result?.data?.claim?.id || id;
      navigate(`/claims/${updatedId}`, { replace: true });
    } catch (err) {
      setError(err.message || 'Could not submit your answer right now.');
      const retrySeconds = err.cause?.response?.data?.retryAfterSeconds;
      if (retrySeconds) setCooldown(retrySeconds);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="page">
        <div className="report-shell">
          <div className="report-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <SkeletonLine width="40%" height="20px" />
            <SkeletonLine width="100%" height="64px" />
            <SkeletonLine width="100%" height="96px" />
          </div>
        </div>
      </div>
    );
  }

  if (!claim) {
    return (
      <div className="page">
        <EmptyState
          title="Claim unavailable"
          description={error || 'This claim could not be found.'}
          actions={
            <Button to="/activity?tab=claims" variant="primary">
              Back to My Claims
            </Button>
          }
        />
      </div>
    );
  }

  const canAttempt =
    claim.role === 'CLAIMANT' && claim.claimStatus === 'QUESTION_PENDING';

  return (
    <div className="page">
      <div className="report-shell">
        <Breadcrumbs
          items={[
            { label: 'My Activity', to: '/activity?tab=claims' },
            { label: 'Claim status', to: `/claims/${claim.id}` },
            { label: 'Answer question' },
          ]}
        />

        <div className="report-card">
          <ClaimStepper activeStep={isSubmitting ? 5 : 4} />

          <header className="report-card__header">
            <div>
              <h1 className="page-header__title">Private verification</h1>
              <p className="page-header__subtitle">
                Answer this question about{' '}
                <strong>{claim.foundItem?.title || 'the found item'}</strong>.
              </p>
            </div>
            <Badge tone="amber">Question ready</Badge>
          </header>

          {error ? (
            <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>
              <AlertCircleIcon />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="claim-question-box">
            <div className="secret-box__heading">
              <ShieldIcon size={16} />
              <span>Question from finder&apos;s private detail</span>
            </div>
            <p className="claim-question-box__text">{claim.question}</p>
          </div>

          {!canAttempt ? (
            <div style={{ marginTop: '1.25rem' }}>
              <EmptyState
                icon={<LockIcon size={22} />}
                title="Question not open for answers"
                description={
                  claim.claimStatus === 'UNDER_REVIEW'
                    ? 'Wait for the finder to finish initial review first.'
                    : 'This claim is no longer accepting answers.'
                }
                actions={
                  <Button to={`/claims/${claim.id}`} variant="primary">
                    View claim status
                  </Button>
                }
              />
            </div>
          ) : (
            <form
              className="report-form"
              style={{ marginTop: '1.25rem' }}
              onSubmit={handleSubmit}
            >
              <div className="form-field">
                <label htmlFor="claim-answer" className="form-label">
                  Your answer
                </label>
                <textarea
                  id="claim-answer"
                  name="answer"
                  placeholder="Describe the specific detail only the owner would know."
                  className="form-textarea"
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    setError('');
                  }}
                  disabled={isSubmitting || cooldown > 0}
                />
                <span className="form-hint">
                  Your answer is encrypted and shared only with the finder for
                  final approval. Contact details remain hidden until approved.
                </span>
              </div>

              {cooldown > 0 ? (
                <p className="form-error" role="status">
                  Please wait {cooldown}s before submitting another answer.
                </p>
              ) : null}

              <div className="report-form__actions">
                <Button
                  to={`/claims/${claim.id}`}
                  variant="outline"
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  disabled={isSubmitting || cooldown > 0}
                >
                  {isSubmitting ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Submitting answer...
                    </>
                  ) : cooldown > 0 ? (
                    `Wait ${cooldown}s`
                  ) : (
                    'Submit answer'
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
