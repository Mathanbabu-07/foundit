import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ALLOWED_IMAGE_TYPES,
  ITEM_CATEGORIES,
  MAX_IMAGE_BYTES,
  getTodayInputDate,
} from '../constants/items.js';
import {
  analyzeItemReport,
  createItemReport,
} from '../services/itemService.js';
import AiAttributesPanel from './AiAttributesPanel.jsx';
import Button from './Button.jsx';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  LockIcon,
  UploadIcon,
} from './Icons.jsx';
import '../pages/Items.css';

const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function ReportItemForm({ kind }) {
  const isFound = kind === 'FOUND';
  const fileInputRef = useRef(null);
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    title: '',
    category: ITEM_CATEGORIES[0],
    description: '',
    location: '',
    reportedAt: getTodayInputDate(),
    privateDetail: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [createdItem, setCreatedItem] = useState(null);
  const [isRetryingAi, setIsRetryingAi] = useState(false);
  const [retryError, setRetryError] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const setSelectedFile = (file) => {
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Please choose a JPEG, PNG, or WebP image file.',
      }));
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        image: 'Image must be 5 MB or smaller.',
      }));
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setFieldErrors((prev) => ({ ...prev, image: '' }));
    setApiError('');
  };

  const clearSelectedFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setImageFile(null);
    setPreviewUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    setApiError('');
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const validate = () => {
    const errors = {};
    if (formData.title.trim().length < 2) {
      errors.title = 'Enter a short title (at least 2 characters).';
    }
    if (!formData.category) {
      errors.category = 'Select a category.';
    }
    if (formData.description.trim().length < 5) {
      errors.description = 'Add a brief description (at least 5 characters).';
    }
    if (formData.location.trim().length < 2) {
      errors.location = isFound
        ? 'Enter where the item was found.'
        : 'Enter where the item was last seen.';
    }
    if (!formData.reportedAt) {
      errors.reportedAt = isFound ? 'Select the date found.' : 'Select the date lost.';
    }
    if (!imageFile) {
      errors.image = 'Upload a JPEG, PNG, or WebP photograph of the item.';
    }
    if (isFound && formData.privateDetail.trim().length < 3) {
      errors.privateDetail =
        'Provide one private identifying detail (at least 3 characters).';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) return;
    if (!validate()) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    setUploadProgress(0);
    setApiError('');
    setSuccessMessage('');

    try {
      const payload = new FormData();
      payload.append('kind', kind);
      payload.append('title', formData.title.trim());
      payload.append('category', formData.category);
      payload.append('description', formData.description.trim());
      payload.append('location', formData.location.trim());
      payload.append('reportedAt', formData.reportedAt);
      payload.append('image', imageFile);

      if (isFound) {
        payload.append('privateDetail', formData.privateDetail.trim());
      }

      const result = await createItemReport(payload, (progressEvent) => {
        if (progressEvent.total) {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total,
          );
          setUploadProgress(percent);
        }
      });

      const savedItem = result?.data?.item;
      setCreatedItem(savedItem || null);
      setSuccessMessage(
        result?.message ||
          `${isFound ? 'Found' : 'Lost'} item report published successfully.`,
      );
    } catch (error) {
      if (Array.isArray(error.details) && error.details.length > 0) {
        const serverFieldErrors = {};
        error.details.forEach((detail) => {
          if (detail.field) {
            serverFieldErrors[detail.field] = detail.message;
          }
        });
        setFieldErrors((prev) => ({ ...prev, ...serverFieldErrors }));
      }
      setApiError(
        error.message || 'Could not submit your item report. Please try again.',
      );
      setUploadProgress(0);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleRetryAnalysis = async () => {
    if (!createdItem?.id || isRetryingAi) return;
    setIsRetryingAi(true);
    setRetryError('');

    try {
      const result = await analyzeItemReport(createdItem.id);
      if (result?.data?.item) {
        setCreatedItem(result.data.item);
        setSuccessMessage('AI image analysis completed successfully.');
      }
    } catch (error) {
      setRetryError(
        error.message || 'AI image analysis failed. Please try again later.',
      );
      setCreatedItem((prev) =>
        prev ? { ...prev, aiAnalysisStatus: 'FAILED' } : prev,
      );
    } finally {
      setIsRetryingAi(false);
    }
  };

  const resetForAnother = () => {
    clearSelectedFile();
    setCreatedItem(null);
    setSuccessMessage('');
    setApiError('');
    setRetryError('');
    setUploadProgress(0);
    setFieldErrors({});
    setFormData({
      title: '',
      category: ITEM_CATEGORIES[0],
      description: '',
      location: '',
      reportedAt: getTodayInputDate(),
      privateDetail: '',
    });
  };

  if (createdItem) {
    return (
      <section className="items-page">
        <div className="container">
          <div className="report-shell">
            <Link to="/dashboard" className="report-back">
              <ArrowLeftIcon />
              Back to dashboard
            </Link>

            <div className="report-card">
              <div className="notice notice--success" role="status">
                <div className="notice__content">
                  <CheckCircleIcon />
                  <span>{successMessage}</span>
                </div>
              </div>

              <div className="report-summary">
                <div className="report-summary__media">
                  <img
                    src={createdItem.imageUrl}
                    alt={createdItem.title}
                    className="report-summary__img"
                  />
                </div>
                <div className="report-summary__info">
                  <div className="detail-panel__badges">
                    <span
                      className={`item-badge ${isFound ? 'item-badge--found' : 'item-badge--lost'}`}
                    >
                      {isFound ? 'Found' : 'Lost'}
                    </span>
                    <span className="item-badge item-badge--open">Open</span>
                  </div>
                  <h1 className="detail-panel__title">{createdItem.title}</h1>
                  <p className="detail-panel__description">
                    {createdItem.description}
                  </p>
                </div>
              </div>

              <div style={{ marginTop: '1.5rem' }}>
                <AiAttributesPanel
                  item={createdItem}
                  isOwner
                  isAnalyzing={isRetryingAi}
                  analysisError={retryError}
                  onRetry={handleRetryAnalysis}
                />
              </div>

              <div className="report-form__actions" style={{ marginTop: '1.5rem' }}>
                <Button variant="outline" onClick={resetForAnother}>
                  Submit another report
                </Button>
                <Button to="/my-reports" variant="outline">
                  My reports
                </Button>
                <Button to={`/items/${createdItem.id}`} variant="primary">
                  View item page
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="items-page">
      <div className="container">
        <div className="report-shell">
          <Link to="/dashboard" className="report-back">
            <ArrowLeftIcon />
            Back to dashboard
          </Link>

          <div className="report-card">
            <header className="report-card__header">
              <div>
                <h1 className="items-page__title">
                  {isFound ? 'Report a found item' : 'Report a lost item'}
                </h1>
                <p className="items-page__subtitle">
                  {isFound
                    ? 'Share public details so the owner can recognize the item, plus one private detail stored encrypted.'
                    : 'Share clear details and a photo to help others spot your misplaced item.'}
                </p>
              </div>
              <span
                className={`item-badge ${isFound ? 'item-badge--found' : 'item-badge--lost'}`}
              >
                {isFound ? 'Found report' : 'Lost report'}
              </span>
            </header>

            {apiError ? (
              <div className="notice notice--error" role="alert">
                <div className="notice__content">
                  <AlertCircleIcon />
                  <span>{apiError}</span>
                </div>
              </div>
            ) : null}

            <form className="report-form" onSubmit={handleSubmit} noValidate>
              <div className="form-field">
                <label htmlFor="item-title" className="form-label">
                  Item title
                </label>
                <input
                  id="item-title"
                  name="title"
                  type="text"
                  placeholder={
                    isFound
                      ? 'e.g., Black leather wallet'
                      : 'e.g., Navy Herschel backpack'
                  }
                  className={`form-input ${fieldErrors.title ? 'form-input--error' : ''}`}
                  value={formData.title}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {fieldErrors.title ? (
                  <span className="form-error">{fieldErrors.title}</span>
                ) : null}
              </div>

              <div className="report-form__row">
                <div className="form-field">
                  <label htmlFor="item-category" className="form-label">
                    Category
                  </label>
                  <select
                    id="item-category"
                    name="category"
                    className="form-select"
                    value={formData.category}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  >
                    {ITEM_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category ? (
                    <span className="form-error">{fieldErrors.category}</span>
                  ) : null}
                </div>

                <div className="form-field">
                  <label htmlFor="item-date" className="form-label">
                    {isFound ? 'Date found' : 'Date lost'}
                  </label>
                  <input
                    id="item-date"
                    name="reportedAt"
                    type="date"
                    max={getTodayInputDate()}
                    className={`form-input ${fieldErrors.reportedAt ? 'form-input--error' : ''}`}
                    value={formData.reportedAt}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.reportedAt ? (
                    <span className="form-error">{fieldErrors.reportedAt}</span>
                  ) : null}
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="item-location" className="form-label">
                  {isFound ? 'Found location' : 'Last seen location'}
                </label>
                <input
                  id="item-location"
                  name="location"
                  type="text"
                  placeholder={
                    isFound
                      ? 'e.g., Student Union front desk'
                      : 'e.g., Main Library, 2nd floor east wing'
                  }
                  className={`form-input ${fieldErrors.location ? 'form-input--error' : ''}`}
                  value={formData.location}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {fieldErrors.location ? (
                  <span className="form-error">{fieldErrors.location}</span>
                ) : null}
              </div>

              <div className="form-field">
                <label htmlFor="item-description" className="form-label">
                  Public description
                </label>
                <textarea
                  id="item-description"
                  name="description"
                  placeholder="Describe visible traits like brand, color, size, or condition. Avoid posting sensitive personal numbers."
                  className={`form-textarea ${fieldErrors.description ? 'form-input--error' : ''}`}
                  value={formData.description}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {fieldErrors.description ? (
                  <span className="form-error">{fieldErrors.description}</span>
                ) : null}
              </div>

              <div className="form-field">
                <span className="form-label">Item photograph</span>
                <input
                  ref={fileInputRef}
                  id="item-image-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={isSubmitting}
                  onChange={(e) => setSelectedFile(e.target.files?.[0])}
                />

                {previewUrl ? (
                  <div className="upload-preview">
                    <img
                      src={previewUrl}
                      alt="Selected item preview"
                      className="upload-preview__img"
                    />
                    <div className="upload-preview__bar">
                      <span>
                        {imageFile?.name} ({formatFileSize(imageFile?.size)})
                      </span>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isSubmitting}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          Replace
                        </Button>
                        <Button
                          variant="danger-outline"
                          size="sm"
                          disabled={isSubmitting}
                          onClick={clearSelectedFile}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="item-image-input"
                    className={`upload-zone ${dragActive ? 'upload-zone--active' : ''} ${fieldErrors.image ? 'upload-zone--error' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                  >
                    <span className="upload-zone__icon">
                      <UploadIcon />
                    </span>
                    <span className="upload-zone__title">
                      Click to upload or drag an image here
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

              {isFound ? (
                <div className="secret-box">
                  <div className="secret-box__heading">
                    <LockIcon size={15} />
                    <label htmlFor="item-private-detail">
                      Private identifying detail (never shown publicly)
                    </label>
                  </div>
                  <input
                    id="item-private-detail"
                    name="privateDetail"
                    type="text"
                    placeholder="e.g., Small blue sticker inside the front pocket"
                    className={`form-input ${fieldErrors.privateDetail ? 'form-input--error' : ''}`}
                    value={formData.privateDetail}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  />
                  <span className="form-hint">
                    Encrypted with AES-256-GCM and stored separately. Never sent
                    to AI or shown publicly.
                  </span>
                  {fieldErrors.privateDetail ? (
                    <span className="form-error">
                      {fieldErrors.privateDetail}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {isSubmitting ? (
                <div className="ai-progress-box" aria-live="polite">
                  <div className="upload-progress" aria-label="Upload progress">
                    <div
                      className="upload-progress__fill"
                      style={{ width: `${Math.max(uploadProgress, 8)}%` }}
                    />
                  </div>
                  <div className="ai-panel__loading" style={{ padding: 0 }}>
                    <span className="spinner spinner--dark" aria-hidden="true" />
                    <span>
                      {uploadProgress < 100
                        ? `Uploading image (${uploadProgress}%)...`
                        : 'FoundIt is analyzing the photograph with AI...'}
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="report-form__actions">
                <Button
                  to="/dashboard"
                  variant="outline"
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={isFound ? 'accent' : 'primary'}
                  size="lg"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      {uploadProgress < 100 ? 'Uploading...' : 'Analyzing photo...'}
                    </>
                  ) : isFound ? (
                    'Publish found report'
                  ) : (
                    'Publish lost report'
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
