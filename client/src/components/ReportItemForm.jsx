import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ALLOWED_IMAGE_TYPES,
  ITEM_CATEGORIES,
  MAX_IMAGE_BYTES,
  getTodayInputDate,
} from '../constants/items.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { createItemReport } from '../services/itemService.js';
import Button from './Button.jsx';
import { AlertCircleIcon, LockIcon, UploadIcon } from './Icons.jsx';
import Badge from './ui/Badge.jsx';
import Breadcrumbs from './ui/Breadcrumbs.jsx';
import '../pages/Items.css';

const phonePattern = /^[+\d][\d\s\-()]{5,18}\d$/;

const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function ReportItemForm({ kind }) {
  const isFound = kind === 'FOUND';
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const submittingRef = useRef(false);

  const [formData, setFormData] = useState({
    title: '',
    category: ITEM_CATEGORIES[0],
    description: '',
    location: '',
    reportedAt: getTodayInputDate(),
    privateDetail: '',
    contactEmail: user?.email || '',
    contactPhone: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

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
      errors.title = 'Enter a short item title.';
    }
    if (!formData.category) {
      errors.category = 'Choose a category.';
    }
    if (formData.description.trim().length < 5) {
      errors.description = 'Add a short description of visible details.';
    }
    if (formData.location.trim().length < 2) {
      errors.location = isFound
        ? 'Enter where you found the item.'
        : 'Enter where you last saw the item.';
    }
    if (!formData.reportedAt) {
      errors.reportedAt = isFound
        ? 'Select the date found.'
        : 'Select the date lost.';
    }
    if (!imageFile) {
      errors.image = 'Add a clear photograph of the item.';
    }
    if (isFound && formData.privateDetail.trim().length < 3) {
      errors.privateDetail =
        'Add one private detail that only the owner would know.';
    }
    if (isFound) {
      const emailTrim = formData.contactEmail.trim();
      if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
        errors.contactEmail = 'Enter a valid contact email address.';
      }
      const phoneTrim = formData.contactPhone.trim();
      if (!phoneTrim || !phonePattern.test(phoneTrim)) {
        errors.contactPhone =
          'Enter a valid contact phone number (kept private until approval).';
      }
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
        payload.append('contactEmail', formData.contactEmail.trim());
        payload.append('contactPhone', formData.contactPhone.trim());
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
      const matchesFound = result?.data?.matchesFound || 0;

      toast.success(
        isFound
          ? 'Your found item report has been submitted successfully.'
          : 'Your lost item report has been submitted successfully.',
      );

      if (savedItem?.aiAnalysisStatus === 'FAILED') {
        toast.warning(
          'AI analysis is temporarily unavailable. Your report is still saved.',
        );
      } else if (matchesFound > 0) {
        toast.info(
          `Found ${matchesFound} potential ${matchesFound === 1 ? 'match' : 'matches'} to review.`,
        );
      } else {
        toast.info('FoundIt is checking for potential matches.');
      }

      if (savedItem?.id) {
        navigate(`/items/${savedItem.id}`, { replace: true });
      } else {
        navigate('/activity?tab=reports', { replace: true });
      }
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
        error.message ||
          "We couldn't submit your report right now. Please try again.",
      );
      setUploadProgress(0);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page">
      <div className="report-shell">
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/dashboard' },
            { label: isFound ? 'Report found item' : 'Report lost item' },
          ]}
        />

        <div className="report-card">
          <header className="report-card__header">
            <div>
              <h1 className="page-header__title">
                {isFound ? 'Report a found item' : 'Report a lost item'}
              </h1>
              <p className="page-header__subtitle">
                {isFound
                  ? 'Add a clear photo and public description, plus one private detail kept hidden for ownership checks.'
                  : 'Add a clear photo and details so FoundIt can check for similar found reports.'}
              </p>
            </div>
            <Badge tone={isFound ? 'teal' : 'blue'}>
              {isFound ? 'Found item' : 'Lost item'}
            </Badge>
          </header>

          {apiError ? (
            <div className="form-alert" role="alert" style={{ marginBottom: '1.25rem' }}>
              <AlertCircleIcon />
              <span>{apiError}</span>
            </div>
          ) : null}

          <form className="report-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="item-title" className="form-label">
                Item title <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="item-title"
                name="title"
                type="text"
                required
                placeholder={
                  isFound
                    ? 'Example: Black leather wallet'
                    : 'Example: Navy canvas backpack'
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
                  Category <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <select
                  id="item-category"
                  name="category"
                  required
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
                  {isFound ? 'Date found' : 'Date lost'}{' '}
                  <span className="required-mark" aria-hidden="true">*</span>
                </label>
                <input
                  id="item-date"
                  name="reportedAt"
                  type="date"
                  required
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
                {isFound ? 'Found location' : 'Last seen location'}{' '}
                <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="item-location"
                name="location"
                type="text"
                required
                placeholder={
                  isFound
                    ? 'Example: Student Union front desk'
                    : 'Example: Main Library, second floor'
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
                Description <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <textarea
                id="item-description"
                name="description"
                required
                placeholder="Share helpful visible details like color, size, brand, or condition. Avoid posting personal numbers."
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
              <span className="form-label">
                Photograph <span className="required-mark" aria-hidden="true">*</span>
              </span>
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
                    <div style={{ display: 'flex', gap: '0.45rem' }}>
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
                  <span className="upload-zone__icon" aria-hidden="true">
                    <UploadIcon />
                  </span>
                  <span className="upload-zone__title">
                    Click to choose a photo or drag it here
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
              <>
                <div className="secret-box">
                  <div className="secret-box__heading">
                    <LockIcon size={15} />
                    <label htmlFor="item-private-detail">
                      Private identifying detail{' '}
                      <span className="required-mark" aria-hidden="true">*</span>
                    </label>
                  </div>
                  <p className="form-hint">
                    Do not include this detail in the public description or photo
                    if possible. Only the real owner will be asked to describe it.
                  </p>
                  <input
                    id="item-private-detail"
                    name="privateDetail"
                    type="text"
                    required
                    placeholder="Example: A small red ribbon tied to the left handle"
                    className={`form-input ${fieldErrors.privateDetail ? 'form-input--error' : ''}`}
                    value={formData.privateDetail}
                    onChange={handleChange}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.privateDetail ? (
                    <span className="form-error">{fieldErrors.privateDetail}</span>
                  ) : null}
                </div>

                <div className="privacy-contact-box">
                  <div className="secret-box__heading">
                    <LockIcon size={15} />
                    <span>Protected handover contact details</span>
                  </div>
                  <p className="form-hint">
                    Your email and phone number are never shown publicly. They are
                    shared only with the claimant after you give final approval.
                  </p>
                  <div className="report-form__row" style={{ marginTop: '0.35rem' }}>
                    <div className="form-field">
                      <label htmlFor="item-contact-email" className="form-label">
                        Contact email{' '}
                        <span className="required-mark" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="item-contact-email"
                        name="contactEmail"
                        type="email"
                        required
                        placeholder="you@example.com"
                        className={`form-input ${fieldErrors.contactEmail ? 'form-input--error' : ''}`}
                        value={formData.contactEmail}
                        onChange={handleChange}
                        disabled={isSubmitting}
                      />
                      {fieldErrors.contactEmail ? (
                        <span className="form-error">{fieldErrors.contactEmail}</span>
                      ) : null}
                    </div>
                    <div className="form-field">
                      <label htmlFor="item-contact-phone" className="form-label">
                        Phone number{' '}
                        <span className="required-mark" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="item-contact-phone"
                        name="contactPhone"
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        className={`form-input ${fieldErrors.contactPhone ? 'form-input--error' : ''}`}
                        value={formData.contactPhone}
                        onChange={handleChange}
                        disabled={isSubmitting}
                      />
                      {fieldErrors.contactPhone ? (
                        <span className="form-error">{fieldErrors.contactPhone}</span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </>
            ) : null}

            {isSubmitting ? (
              <div className="progress-box" aria-live="polite">
                <div className="upload-progress" aria-label="Upload progress">
                  <div
                    className="upload-progress__fill"
                    style={{ width: `${Math.max(uploadProgress, 8)}%` }}
                  />
                </div>
                <span className="form-hint">
                  {uploadProgress < 100
                    ? `Uploading photo (${uploadProgress}%)...`
                    : 'Analyzing image and checking for matches...'}
                </span>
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
                variant={isFound ? 'secondary' : 'primary'}
                size="lg"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    {uploadProgress < 100 ? 'Uploading...' : 'Submitting...'}
                  </>
                ) : isFound ? (
                  'Submit found report'
                ) : (
                  'Submit lost report'
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
