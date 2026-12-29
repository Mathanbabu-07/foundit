import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Button from '../components/Button.jsx';
import ClaimStepper from '../components/ClaimStepper.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  CheckCircleIcon,
  LockIcon,
  MailIcon,
  PhoneIcon,
  ShieldIcon,
  SparkIcon,
} from '../components/Icons.jsx';
import Badge from '../components/ui/Badge.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { SkeletonLine } from '../components/ui/Skeleton.jsx';
import { formatItemDate } from '../constants/items.js';
import { getClaimStatusMeta } from '../constants/status.js';
import { useToast } from '../context/ToastContext.jsx';
import {
  fetchClaimById,
  fetchClaimContact,
  finalClaimDecision,
  markClaimReturned,
  reviewClaim,
} from '../services/claimService.js';
import './Items.css';

const getActiveStep = (status) => {
  switch (status) {
    case 'UNDER_REVIEW':
      return 2;
    case 'PRELIMINARILY_ACCEPTED':
      return 3;
    case 'QUESTION_PENDING':
      return 4;
    case 'ANSWER_SUBMITTED':
    case 'MANUAL_REVIEW':
      return 5;
    case 'FINAL_APPROVED':
      return 6;
    case 'RETURNED':
      return 7;
    default:
      return 2;
  }
};

export default function ClaimDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [claim, setClaim] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [contactData, setContactData] = useState(null);
  const [isLoadingContact, setIsLoadingContact] = useState(false);

  const [isActing, setIsActing] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmReturn, setConfirmReturn] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const loadClaim = async () => {
      setIsLoading(true);
      setError('');

      try {
        const result = await fetchClaimById(id, controller.signal);
        if (result?.success && result.data?.claim) {
          setClaim(result.data.claim);
        } else {
          setError('This claim could not be found.');
        }
      } catch (err) {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') {
          return;
        }
        setError(err.message || 'Could not load this claim.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadClaim();
    return () => controller.abort();
  }, [id]);

  const handleLoadContact = async () => {
    if (!claim || isLoadingContact) return;
    setIsLoadingContact(true);

    try {
      const result = await fetchClaimContact(claim.id);
      if (result?.success && result.data) {
        setContactData(result.data);
      }
    } catch (err) {
      toast.error(err.message || 'Contact details are not available right now.');
    } finally {
      setIsLoadingContact(false);
    }
  };

  const handleReview = async (action) => {
    if (!claim || isActing) return;
    setIsActing(true);

    try {
      const res = await reviewClaim(claim.id, action, rejectReason.trim());
      if (res?.data?.claim) {
        setClaim(res.data.claim);
        setShowRejectBox(false);
        setRejectReason('');
        toast.success(
          action === 'ACCEPT'
            ? 'Claim accepted! The claimant received a verification question.'
            : 'Claim declined and the claimant has been notified.',
        );
      }
    } catch (err) {
      toast.error(err.message || 'Could not update this claim.');
    } finally {
      setIsActing(false);
    }
  };

  const handleFinalDecision = async (action) => {
    if (!claim || isActing) return;
    setIsActing(true);

    try {
      const res = await finalClaimDecision(claim.id, action, rejectReason.trim());
      if (res?.data?.claim) {
        setClaim(res.data.claim);
        setShowRejectBox(false);
        setRejectReason('');
        toast.success(
          action === 'APPROVE'
            ? 'Claim approved! Contact details are now unlocked.'
            : 'Claim rejected. Contact details remain hidden.',
        );
      }
    } catch (err) {
      toast.error(err.message || 'Could not save your final decision.');
    } finally {
      setIsActing(false);
    }
  };

  const handleMarkReturned = async () => {
    if (!claim || isActing) return;
    setIsActing(true);

    try {
      const res = await markClaimReturned(claim.id);
      if (res?.data?.claim) {
        setClaim(res.data.claim);
        toast.success('Item marked as returned and competing claims closed.');
      }
      setConfirmReturn(false);
    } catch (err) {
      toast.error(err.message || 'Could not mark this item as returned.');
      setConfirmReturn(false);
    } finally {
      setIsActing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="page">
        <div className="report-shell">
          <div className="report-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <SkeletonLine width="30%" height="18px" />
            <SkeletonLine width="65%" height="26px" />
            <SkeletonLine width="100%" height="80px" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !claim) {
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

  const found = claim.foundItem;
  const isClaimant = claim.role === 'CLAIMANT';
  const isFinder = claim.role === 'FINDER';
  const statusMeta = getClaimStatusMeta(claim.claimStatus);
  const canAnswer = isClaimant && claim.claimStatus === 'QUESTION_PENDING';
  const canReviewInitial = isFinder && claim.claimStatus === 'UNDER_REVIEW';
  const canFinalDecide =
    isFinder &&
    ['ANSWER_SUBMITTED', 'MANUAL_REVIEW', 'QUESTION_PENDING'].includes(
      claim.claimStatus,
    );
  const canMarkReturned = isFinder && claim.claimStatus === 'FINAL_APPROVED';
  const isContactUnlocked = Boolean(claim.contactUnlocked);

  const comparison = claim.aiComparison;
  const comparisonPct =
    typeof comparison?.similarityScore === 'number'
      ? Math.round(Math.max(0, Math.min(1, comparison.similarityScore)) * 100)
      : null;

  return (
    <div className="page">
      <div className="report-shell">
        <Breadcrumbs
          items={[
            { label: 'My Activity', to: '/activity?tab=claims' },
            { label: found?.title || 'Claim status' },
          ]}
        />

        <article className="report-card">
          {!['REJECTED', 'CANCELLED'].includes(claim.claimStatus) ? (
            <ClaimStepper activeStep={getActiveStep(claim.claimStatus)} />
          ) : null}

          <header className="report-card__header">
            <div>
              <h1 className="page-header__title">
                {isFinder ? 'Review claim' : 'Claim status'}
              </h1>
              <p className="page-header__subtitle">
                {found?.title || 'Found item claim'}
              </p>
            </div>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          </header>

          <dl className="detail-meta">
            <div>
              <dt className="detail-meta__label">Your role</dt>
              <dd className="detail-meta__value">
                {isClaimant ? 'Claimant' : 'Finder'}
              </dd>
            </div>
            <div>
              <dt className="detail-meta__label">Claimed by</dt>
              <dd className="detail-meta__value">
                {claim.claimantName || 'FoundIt member'}
              </dd>
            </div>
            <div>
              <dt className="detail-meta__label">Submitted on</dt>
              <dd className="detail-meta__value">
                {formatItemDate(claim.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="detail-meta__label">
                {claim.claimStatus === 'RETURNED' ? 'Returned on' : 'Approved on'}
              </dt>
              <dd className="detail-meta__value">
                {claim.claimStatus === 'RETURNED' && claim.returnedAt
                  ? formatItemDate(claim.returnedAt)
                  : claim.finalApprovedAt
                    ? formatItemDate(claim.finalApprovedAt)
                    : 'Pending'}
              </dd>
            </div>
          </dl>

          {/* Status banners */}
          {claim.claimStatus === 'UNDER_REVIEW' && isClaimant ? (
            <div className="privacy-note" style={{ marginTop: '1.1rem' }}>
              <ShieldIcon size={16} />
              <span>
                Your claim is awaiting review by the finder. You will be
                notified as soon as they accept or decline it.
              </span>
            </div>
          ) : null}

          {claim.claimStatus === 'ANSWER_SUBMITTED' && isClaimant ? (
            <div className="privacy-note" style={{ marginTop: '1.1rem' }}>
              <ShieldIcon size={16} />
              <span>
                Your answer has been submitted. Contact details will unlock only
                if the finder gives final approval.
              </span>
            </div>
          ) : null}

          {claim.claimStatus === 'MANUAL_REVIEW' ? (
            <div className="status-banner status-banner--warning" style={{ marginTop: '1.1rem' }}>
              <ShieldIcon size={18} />
              <span>
                {isFinder
                  ? 'The automated check was inconclusive. Please carefully review the submitted answer below before deciding.'
                  : 'Your answer has been sent to the finder for manual review before contact details can be shared.'}
              </span>
            </div>
          ) : null}

          {claim.claimStatus === 'REJECTED' ? (
            <div className="status-banner status-banner--danger" style={{ marginTop: '1.1rem' }}>
              <LockIcon size={16} />
              <span>
                This claim was declined.
                {claim.finalRejectionReason || claim.rejectionReason
                  ? ` Reason: ${claim.finalRejectionReason || claim.rejectionReason}`
                  : ' Contact details remain hidden.'}
              </span>
            </div>
          ) : null}

          {claim.claimStatus === 'CANCELLED' ? (
            <div className="privacy-note" style={{ marginTop: '1.1rem' }}>
              <LockIcon size={15} />
              <span>
                This found item was marked returned to another verified owner,
                so this claim has been closed.
              </span>
            </div>
          ) : null}

          {claim.claimStatus === 'RETURNED' ? (
            <div className="secret-box" style={{ marginTop: '1.1rem' }}>
              <div className="secret-box__heading">
                <CheckCircleIcon size={16} />
                <span>Handover completed</span>
              </div>
              <p className="form-hint">
                This item has been marked as returned. Thank you for helping
                reunite it with its owner!
              </p>
            </div>
          ) : null}

          {/* Submitted Claim Evidence */}
          <section className="claim-evidence-section">
            <h2 className="section-bar__title" style={{ marginBottom: '0.65rem' }}>
              Submitted claim details
            </h2>
            <div className="claim-evidence-card">
              {claim.claimantImageUrl ? (
                <img
                  src={claim.claimantImageUrl}
                  alt={claim.claimedItemName || 'Claim evidence'}
                  className="claim-evidence-card__img"
                />
              ) : null}
              <div className="claim-evidence-card__body">
                <p className="claim-evidence-card__title">
                  {claim.claimedItemName || 'Item claim'}
                </p>
                <p className="claim-evidence-card__desc">
                  {claim.claimantDescription}
                </p>
                <div className="item-card__meta">
                  <div className="item-card__meta-row">
                    <strong>Category:</strong> {claim.claimedCategory}
                  </div>
                  <div className="item-card__meta-row">
                    <strong>Lost location:</strong> {claim.lostLocation || 'Not specified'}
                  </div>
                  {claim.lostDate ? (
                    <div className="item-card__meta-row">
                      <strong>Date lost:</strong> {formatItemDate(claim.lostDate)}
                    </div>
                  ) : null}
                  {claim.additionalIdentifyingInformation ? (
                    <div className="item-card__meta-row" style={{ alignItems: 'flex-start' }}>
                      <strong>Extra details:</strong>{' '}
                      {claim.additionalIdentifyingInformation}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          {/* Supporting Similarity Comparison (never proves ownership) */}
          {comparison ? (
            <section className="ai-panel" style={{ marginTop: '1.25rem' }}>
              <div className="ai-panel__header">
                <div className="ai-panel__title-group">
                  <span className="ai-panel__icon" aria-hidden="true">
                    <SparkIcon size={14} />
                  </span>
                  <h2 className="ai-panel__title">Comparison summary</h2>
                </div>
                {comparisonPct !== null ? (
                  <Badge
                    tone={
                      comparison.comparisonStatus === 'HIGH_SIMILARITY'
                        ? 'teal'
                        : comparison.comparisonStatus === 'LOW_SIMILARITY'
                          ? 'amber'
                          : 'blue'
                    }
                  >
                    {comparisonPct}/100 similarity
                  </Badge>
                ) : (
                  <Badge tone="neutral">Review manually</Badge>
                )}
              </div>

              <p className="ai-panel__description">{comparison.summary}</p>

              {(comparison.matchedAttributes?.length > 0 ||
                comparison.differences?.length > 0) ? (
                <div className="ai-grid">
                  <div>
                    <span className="detail-meta__label">Matching traits</span>
                    {comparison.matchedAttributes?.length > 0 ? (
                      <ul className="feature-bullets">
                        {comparison.matchedAttributes.map((trait) => (
                          <li key={trait}>{trait}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="ai-panel__empty">None highlighted</p>
                    )}
                  </div>
                  <div>
                    <span className="detail-meta__label">Notable differences</span>
                    {comparison.differences?.length > 0 ? (
                      <ul className="feature-bullets">
                        {comparison.differences.map((diff) => (
                          <li key={diff}>{diff}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="ai-panel__empty">None highlighted</p>
                    )}
                  </div>
                </div>
              ) : null}

              <p className="ai-disclaimer">
                Automated comparison is a supporting signal only and never proves
                ownership or approves a claim automatically.
              </p>
            </section>
          ) : null}

          {/* Private Question & Answer */}
          {claim.question ? (
            <div className="claim-question-box" style={{ marginTop: '1.25rem' }}>
              <span className="detail-meta__label">Verification question</span>
              <p className="claim-question-box__text">{claim.question}</p>

              {isFinder && claim.answerSubmissionStatus === 'SUBMITTED' ? (
                <div className="finder-answer-review">
                  <span className="detail-meta__label">
                    Claimant&apos;s submitted answer
                  </span>
                  <p className="finder-answer-review__text">
                    {claim.submittedAnswer || 'Answer recorded'}
                  </p>
                  {claim.aiAssessment?.summary ? (
                    <div className="privacy-note" style={{ marginTop: '0.5rem' }}>
                      <SparkIcon size={15} />
                      <span>{claim.aiAssessment.summary}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Finder Preliminary Review Controls */}
          {canReviewInitial ? (
            <div className="finder-decision-box">
              <h2 className="section-bar__title">Step 1: Initial review</h2>
              <p className="form-hint">
                If the submitted description looks plausible, accept this claim
                to send the claimant a private verification question.
              </p>
              {showRejectBox ? (
                <div className="form-field" style={{ marginTop: '0.5rem' }}>
                  <label className="form-label" htmlFor="reject-reason">
                    Optional reason for declining
                  </label>
                  <textarea
                    id="reject-reason"
                    className="form-textarea"
                    style={{ minHeight: '72px' }}
                    placeholder="Example: Color and location do not match the found item."
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    disabled={isActing}
                  />
                  <div className="report-form__actions">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isActing}
                      onClick={() => setShowRejectBox(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isActing}
                      onClick={() => handleReview('REJECT')}
                    >
                      {isActing ? 'Declining...' : 'Confirm decline'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="detail-owner-actions" style={{ marginTop: '0.5rem' }}>
                  <Button
                    variant="secondary"
                    disabled={isActing}
                    onClick={() => handleReview('ACCEPT')}
                  >
                    {isActing ? 'Accepting...' : 'Accept for verification'}
                  </Button>
                  <Button
                    variant="danger-outline"
                    disabled={isActing}
                    onClick={() => setShowRejectBox(true)}
                  >
                    Reject claim
                  </Button>
                </div>
              )}
            </div>
          ) : null}

          {/* Finder Final Approval Controls */}
          {canFinalDecide ? (
            <div className="finder-decision-box">
              <h2 className="section-bar__title">Final ownership decision</h2>
              <p className="form-hint">
                Approving this claim unlocks both parties&apos; email and phone
                number so you can coordinate a safe handover in public.
              </p>
              {showRejectBox ? (
                <div className="form-field" style={{ marginTop: '0.5rem' }}>
                  <label className="form-label" htmlFor="final-reject-reason">
                    Optional reason for rejecting
                  </label>
                  <textarea
                    id="final-reject-reason"
                    className="form-textarea"
                    style={{ minHeight: '72px' }}
                    placeholder="Example: Verification answer did not match the private detail."
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    disabled={isActing}
                  />
                  <div className="report-form__actions">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isActing}
                      onClick={() => setShowRejectBox(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isActing}
                      onClick={() => handleFinalDecision('REJECT')}
                    >
                      {isActing ? 'Rejecting...' : 'Confirm reject'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="detail-owner-actions" style={{ marginTop: '0.5rem' }}>
                  <Button
                    variant="secondary"
                    disabled={isActing}
                    onClick={() => handleFinalDecision('APPROVE')}
                  >
                    {isActing ? 'Approving...' : 'Approve & unlock contact'}
                  </Button>
                  <Button
                    variant="danger-outline"
                    disabled={isActing}
                    onClick={() => setShowRejectBox(true)}
                  >
                    Reject claim
                  </Button>
                </div>
              )}
            </div>
          ) : null}

          {/* Contact Unlock Box */}
          {isContactUnlocked ? (
            <div className="secret-box" style={{ marginTop: '1.25rem' }}>
              <div className="secret-box__heading">
                <CheckCircleIcon size={16} />
                <span>Handover contact unlocked</span>
              </div>
              <p className="form-hint">
                Meet in a safe public location and verify the item directly
                before completing handover.
              </p>

              {contactData?.contact ? (
                <div className="contact-reveal">
                  <div>
                    <span className="detail-meta__label">
                      {contactData.contactRole === 'FINDER' ? 'Finder' : 'Claimant'}
                    </span>
                    <p className="detail-meta__value">{contactData.contact.name}</p>
                  </div>
                  <div>
                    <span className="detail-meta__label">
                      <MailIcon size={13} /> Email
                    </span>
                    <p className="detail-meta__value">
                      <a
                        href={`mailto:${contactData.contact.email}`}
                        className="section-bar__link"
                      >
                        {contactData.contact.email}
                      </a>
                    </p>
                  </div>
                  {contactData.contact.phone ? (
                    <div>
                      <span className="detail-meta__label">
                        <PhoneIcon size={13} /> Phone
                      </span>
                      <p className="detail-meta__value">
                        <a
                          href={`tel:${contactData.contact.phone}`}
                          className="section-bar__link"
                        >
                          {contactData.contact.phone}
                        </a>
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isLoadingContact}
                    onClick={handleLoadContact}
                  >
                    {isLoadingContact ? 'Loading contact...' : 'Show contact details'}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="privacy-note" style={{ marginTop: '1.25rem' }}>
              <LockIcon size={15} />
              <span>
                Email and phone contact details stay hidden until the finder
                gives final approval.
              </span>
            </div>
          )}

          <div className="report-form__actions" style={{ marginTop: '1.5rem' }}>
            {found ? (
              <Button to={`/items/${found.id}`} variant="outline">
                View found item
              </Button>
            ) : null}
            {canAnswer ? (
              <Button to={`/claims/${claim.id}/verify`} variant="secondary">
                Answer question
              </Button>
            ) : null}
            {canMarkReturned ? (
              <Button
                variant="primary"
                disabled={isActing}
                onClick={() => setConfirmReturn(true)}
              >
                Mark as returned
              </Button>
            ) : null}
          </div>
        </article>
      </div>

      <ConfirmDialog
        open={confirmReturn}
        title="Confirm item handover?"
        description="This marks the found item as returned and automatically closes any other pending claims for this item."
        confirmLabel="Mark as returned"
        isBusy={isActing}
        onConfirm={handleMarkReturned}
        onCancel={() => setConfirmReturn(false)}
      />
    </div>
  );
}
