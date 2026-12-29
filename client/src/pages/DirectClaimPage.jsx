import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import {
  AlertCircleIcon,
  LockIcon,
  UploadIcon,
} from '../components/Icons.jsx';
import Badge from '../components/ui/Badge.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { SkeletonLine } from '../components/ui/Skeleton.jsx';
import {
  ALLOWED_IMAGE_TYPES,
  ITEM_CATEGORIES,
  MAX_IMAGE_BYTES,
  formatItemDate,
  getTodayInputDate,
} from '../constants/items.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { createDirectClaim } from '../services/claimService.js';
import { fetchItemById } from '../services/itemService.js';
import './Items.css';

export default function DirectClaimPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const submittingRef = useRef(false);

  const matchId = searchParams.get('matchId') || '';
  const lostItemId = searchParams.get('lostItemId') || '';

  const [foundItem, setFoundItem] = useState(null);
  const [isLoadingItem, setIsLoadingItem] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [formData, setFormData] = useState({
    claimedItemName: '',
    claimedCategory: ITEM_CATEGORIES[0],
    claimantDescription: '',
    lostLocation: '',
    lostDate: getTodayInputDate(),
    additionalIdentifyingInformation: '',
    claimantEmail: user?.email || '',
    claimantPhone: '',
    privacyAccepted: false,
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    fetchItemById(id, controller.signal)
      .then((res) => {
        if (res?.success && res.data?.item) {
          const item = res.data.item;
          if (item.kind !== 'FOUND') {
            setLoadError('Only found items can be claimed.');
            return;
          }
          setFoundItem(item);
          setFormData((prev) => ({
            ...prev,
            claimedCategory: item.category || prev.claimedCategory,
          }));
        } else {
          setLoadError('This found item could not be found.');
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err.cause?.code === 'ERR_CANCELED') return;
        setLoadError(err.message || 'Could not load this found item.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingItem(false);
      });

    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (file) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Please choose a JPEG, PNG, or WebP image.',
      }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Please choose an image that is 5 MB or smaller.',
      }));
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setFieldErrors((prev) => ({ ...prev, image: '' }));
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
  };

  const validate = () => {
    const errors = {};
    if (formData.claimedItemName.trim().length < 2) {
      errors.claimedItemName = 'Enter the name of the item you lost.';
    }
    if (formData.claimantDescription.trim().length < 10) {
      errors.claimantDescription =
        'Describe your item in at least 10 characters.';
    }
    if (formData.lostLocation.trim().length < 2) {
      errors.lostLocation = 'Enter where you lost it.';
    }
    if (!formData.lostDate) {
      errors.lostDate = 'Select the date you lost it.';
    }
    if (
      formData.claimantEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.claimantEmail.trim())
    ) {
      errors.claimantEmail = 'Enter a valid email address.';
    }
    if (!formData.privacyAccepted) {
      errors.privacyAccepted = 'Please confirm the privacy notice to continue.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || !validate()) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    setApiError('');

    try {
      const payload = new FormData();
      payload.append('foundItemId', id);
      if (matchId) payload.append('matchId', matchId);
      if (lostItemId) payload.append('lostItemId', lostItemId);
      payload.append('claimedItemName', formData.claimedItemName.trim());
      payload.append('claimedCategory', formData.claimedCategory);
      payload.append('claimantDescription', formData.claimantDescription.trim());
      payload.append('lostLocation', formData.lostLocation.trim());
      payload.append('lostDate', formData.lostDate);
      payload.append(
        'additionalIdentifyingInformation',
        formData.additionalIdentifyingInformation.trim(),
      );
      if (formData.claimantEmail.trim()) {
        payload.append('claimantEmail', formData.claimantEmail.trim());
      }
      if (formData.claimantPhone.trim()) {
        payload.append('claimantPhone', formData.claimantPhone.trim());
      }
      payload.append('privacyAccepted', String(formData.privacyAccepted));
      if (imageFile) payload.append('image', imageFile);

      const res = await createDirectClaim(payload);
      const claimId = res?.data?.claim?.id;
      toast.success(
        'Claim submitted! The finder has been notified to review your request.',
      );
      navigate(claimId ? `/claims/${claimId}` : '/activity?tab=claims', {
        replace: true,
      });
    } catch (err) {
      if (err.status === 409 && err.details?.claimId) {
        toast.info('Opening your existing claim for this item.');
        navigate(`/claims/${err.details.claimId}`, { replace: true });
        return;
      }
      setApiError(
        err.message || "We couldn't submit your claim right now. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (isLoadingItem) {
    return (
      <div className="page">
        <div className="report-shell">
          <div className="report-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <SkeletonLine width="35%" height="20px" />
            <SkeletonLine width="100%" height="80px" />
            <SkeletonLine width="100%" height="180px" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !foundItem) {
    return (
      <div className="page">
        <EmptyState
          title="Cannot claim this item"
          description={loadError || 'This found item is unavailable.'}
          actions={
            <Button to="/found-items" variant="primary">
              Browse found items
            </Button>
          }
        />
      </div>
    );
  }

  const isOwner = Boolean(user?.id && foundItem.createdBy?.id === user.id);
  const isUnavailable = foundItem.status !== 'OPEN';

  if (isOwner || isUnavailable) {
    return (
      <div className="page">
        <EmptyState
          title={isOwner ? 'This is your own report' : 'Item no longer open'}
          description={
            isOwner
              ? 'You cannot submit a claim for a found item you reported.'
              : 'This found item is no longer accepting new claims.'
          }
          actions={
            <Button to={`/items/${foundItem.id}`} variant="primary">
              Back to item
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="report-shell">
        <Breadcrumbs
          items={[
            { label: 'Found Items', to: '/found-items' },
            { label: foundItem.title, to: `/items/${foundItem.id}` },
            { label: 'Claim item' },
          ]}
        />

        <div className="claim-target-card">
          <img
            src={foundItem.imageUrl}
            alt={foundItem.title}
            className="claim-target-card__img"
          />
          <div className="claim-target-card__body">
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <Badge tone="teal">Found item</Badge>
              <Badge tone="neutral">{foundItem.category}</Badge>
            </div>
            <h2 className="claim-target-card__title">{foundItem.title}</h2>
            <p className="claim-target-card__meta">
              Found at {foundItem.location} · {formatItemDate(foundItem.reportedAt)}
            </p>
          </div>
        </div>

        <div className="report-card">
          <header className="report-card__header">
            <div>
              <h1 className="page-header__title">Claim this item</h1>
              <p className="page-header__subtitle">
                Share details showing this belongs to you. No prior lost report
                is required. Your contact information stays hidden until the
                finder approves your claim.
              </p>
            </div>
          </header>

          {apiError ? (
            <div className="form-alert" role="alert" style={{ marginBottom: '1rem' }}>
              <AlertCircleIcon />
              <span>{apiError}</span>
            </div>
          ) : null}

          <form className="report-form" onSubmit={handleSubmit} noValidate>
            <div className="report-form__row">
              <div className="form-field">
                <label className="form-label" htmlFor="claim-name">
                  Your name
                </label>
                <input
                  id="claim-name"
                  type="text"
                  className="form-input"
                  value={user?.name || ''}
                  disabled
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="claim-item-name">
                  Item name{' '}
                  <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <input
                  id="claim-item-name"
                  name="claimedItemName"
                  type="text"
                  required
                  placeholder="Example: Navy running shoe"
                  className={`form-input ${fieldErrors.claimedItemName ? 'form-input--error' : ''}`}
                  value={formData.claimedItemName}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {fieldErrors.claimedItemName ? (
                  <span className="form-error">{fieldErrors.claimedItemName}</span>
                ) : null}
              </div>
            </div>

            <div className="report-form__row">
              <div className="form-field">
                <label className="form-label" htmlFor="claim-category">
                  Category{' '}
                  <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <select
                  id="claim-category"
                  name="claimedCategory"
                  className="form-select"
                  value={formData.claimedCategory}
                  onChange={handleChange}
                  disabled={isSubmitting}
                >
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="claim-lost-date">
                  Date lost{' '}
                  <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <input
                  id="claim-lost-date"
                  name="lostDate"
                  type="date"
                  required
                  max={getTodayInputDate()}
                  className={`form-input ${fieldErrors.lostDate ? 'form-input--error' : ''}`}
                  value={formData.lostDate}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {fieldErrors.lostDate ? (
                  <span className="form-error">{fieldErrors.lostDate}</span>
                ) : null}
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="claim-location">
                Where did you lose it?{' '}
                <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="claim-location"
                name="lostLocation"
                type="text"
                required
                placeholder="Example: College sports complex near lockers"
                className={`form-input ${fieldErrors.lostLocation ? 'form-input--error' : ''}`}
                value={formData.lostLocation}
                onChange={handleChange}
                disabled={isSubmitting}
              />
              {fieldErrors.lostLocation ? (
                <span className="form-error">{fieldErrors.lostLocation}</span>
              ) : null}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="claim-description">
                Describe your item{' '}
                <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <textarea
                id="claim-description"
                name="claimantDescription"
                required
                placeholder="Include color, size, brand, condition, or anything that helps confirm this item is yours."
                className={`form-textarea ${fieldErrors.claimantDescription ? 'form-input--error' : ''}`}
                value={formData.claimantDescription}
                onChange={handleChange}
                disabled={isSubmitting}
              />
              {fieldErrors.claimantDescription ? (
                <span className="form-error">{fieldErrors.claimantDescription}</span>
              ) : null}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="claim-extra">
                Additional identifying information (optional)
              </label>
              <textarea
                id="claim-extra"
                name="additionalIdentifyingInformation"
                placeholder="Any unique mark, wear pattern, accessory, or detail you remember."
                className="form-textarea"
                style={{ minHeight: '78px' }}
                value={formData.additionalIdentifyingInformation}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>

            <div className="form-field">
              <span className="form-label">Photo of your item (optional)</span>
              <input
                ref={fileInputRef}
                id="claim-image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={isSubmitting}
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              {previewUrl ? (
                <div className="upload-preview">
                  <img
                    src={previewUrl}
                    alt="Claim evidence preview"
                    className="upload-preview__img"
                  />
                  <div className="upload-preview__bar">
                    <span>{imageFile?.name}</span>
                    <Button
                      variant="danger-outline"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={clearFile}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="claim-image-input"
                  className="upload-zone"
                  style={{ padding: '1.15rem 1rem' }}
                >
                  <span className="upload-zone__icon" aria-hidden="true">
                    <UploadIcon size={18} />
                  </span>
                  <span className="upload-zone__title">
                    Upload an old photo if you have one
                  </span>
                  <span className="upload-zone__meta">
                    JPEG, PNG, or WebP up to 5 MB
                  </span>
                </label>
              )}
              {fieldErrors.image ? (
                <span className="form-error">{fieldErrors.image}</span>
              ) : null}
            </div>

            <div className="privacy-contact-box">
              <div className="secret-box__heading">
                <LockIcon size={15} />
                <span>Protected contact details</span>
              </div>
              <p className="form-hint">
                Shared with the finder only after final approval.
              </p>
              <div className="report-form__row" style={{ marginTop: '0.35rem' }}>
                <div className="form-field">
                  <label className="form-label" htmlFor="claim-email">
                    Email
                  </label>
                  <input
                    id="claim-email"
                    name="claimantEmail"
                    type="email"
                    className={`form-input ${fieldErrors.claimantEmail ? 'form-input--error' : ''}`}
                    value={formData.claimantEmail}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.claimantEmail ? (
                    <span className="form-error">{fieldErrors.claimantEmail}</span>
                  ) : null}
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="claim-phone">
                    Phone number (optional)
                  </label>
                  <input
                    id="claim-phone"
                    name="claimantPhone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    className="form-input"
                    value={formData.claimantPhone}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  />
                </div>
              </div>
            </div>

            <label className="filter-checkbox" style={{ alignItems: 'flex-start' }}>
              <input
                type="checkbox"
                name="privacyAccepted"
                checked={formData.privacyAccepted}
                onChange={handleChange}
                disabled={isSubmitting}
                style={{ marginTop: '0.2rem' }}
              />
              <span style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                I understand my claim details are shared with the finder for
                review, and my contact details remain hidden until final
                approval.
              </span>
            </label>
            {fieldErrors.privacyAccepted ? (
              <span className="form-error">{fieldErrors.privacyAccepted}</span>
            ) : null}

            <div className="report-form__actions">
              <Button
                to={`/items/${foundItem.id}`}
                variant="outline"
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Submitting claim...
                  </>
                ) : (
                  'Submit claim'
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
