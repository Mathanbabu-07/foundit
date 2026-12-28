import Button from './Button.jsx';
import { AlertCircleIcon, SparkIcon } from './Icons.jsx';
import '../pages/Items.css';

const STATUS_META = {
  COMPLETED: { label: 'Completed', className: 'ai-status--completed' },
  PENDING: { label: 'Pending', className: 'ai-status--pending' },
  FAILED: { label: 'Failed', className: 'ai-status--failed' },
};

export default function AiAttributesPanel({
  item,
  isOwner = false,
  isAnalyzing = false,
  analysisError = '',
  onRetry,
}) {
  if (!item) return null;

  const status = item.aiAnalysisStatus || 'PENDING';
  const statusMeta = STATUS_META[status] || STATUS_META.PENDING;
  const attrs = item.aiAttributes;
  const hasAttrs = Boolean(attrs && attrs.description);

  return (
    <section className="ai-panel" aria-label="AI Identified Details">
      <div className="ai-panel__header">
        <div className="ai-panel__title-group">
          <span className="ai-panel__icon" aria-hidden="true">
            <SparkIcon size={17} />
          </span>
          <h2 className="ai-panel__title">AI Identified Details</h2>
        </div>

        <span className={`ai-status ${statusMeta.className}`}>
          {isAnalyzing ? 'Analyzing...' : statusMeta.label}
        </span>
      </div>

      {analysisError ? (
        <div className="notice notice--error" role="alert" style={{ marginBottom: 0 }}>
          <div className="notice__content">
            <AlertCircleIcon />
            <span>{analysisError}</span>
          </div>
        </div>
      ) : null}

      {isAnalyzing ? (
        <div className="ai-panel__loading" aria-live="polite">
          <span className="spinner spinner--dark" aria-hidden="true" />
          <span>FoundIt is analyzing the photograph with Gemini Vision...</span>
        </div>
      ) : hasAttrs ? (
        <>
          <p className="ai-panel__description">{attrs.description}</p>

          <dl className="ai-grid">
            <div>
              <dt className="detail-meta__label">Item type</dt>
              <dd className="detail-meta__value">{attrs.itemType || '—'}</dd>
            </div>
            <div>
              <dt className="detail-meta__label">AI category</dt>
              <dd className="detail-meta__value">{attrs.category || '—'}</dd>
            </div>
            <div>
              <dt className="detail-meta__label">Brand</dt>
              <dd className="detail-meta__value">
                {attrs.brand || 'Not clearly visible'}
              </dd>
            </div>
            <div>
              <dt className="detail-meta__label">Colors</dt>
              <dd className="detail-meta__value">
                {Array.isArray(attrs.color) && attrs.color.length > 0 ? (
                  <div className="ai-tags">
                    {attrs.color.map((color) => (
                      <span key={color} className="ai-tag">
                        {color}
                      </span>
                    ))}
                  </div>
                ) : (
                  'Not clearly visible'
                )}
              </dd>
            </div>
          </dl>

          <div>
            <span className="detail-meta__label">Visible special marks</span>
            {Array.isArray(attrs.specialMarks) && attrs.specialMarks.length > 0 ? (
              <div className="ai-tags" style={{ marginTop: '0.35rem' }}>
                {attrs.specialMarks.map((mark) => (
                  <span key={mark} className="ai-tag ai-tag--mark">
                    {mark}
                  </span>
                ))}
              </div>
            ) : (
              <p className="form-hint" style={{ marginTop: '0.2rem' }}>
                None clearly visible in the photo.
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="ai-panel__empty">
          {status === 'FAILED'
            ? 'Your report is saved safely, but AI image analysis could not be completed. You can retry analysis below.'
            : 'AI image analysis is pending for this photograph.'}
        </p>
      )}

      <p className="ai-disclaimer">
        AI-generated details may be inaccurate. Always compare with the
        photograph and the reporter&apos;s original description.
      </p>

      {isOwner && typeof onRetry === 'function' ? (
        <div className="ai-panel__actions">
          <Button
            variant={status === 'COMPLETED' ? 'outline' : 'accent'}
            size="sm"
            disabled={isAnalyzing}
            onClick={onRetry}
          >
            {isAnalyzing
              ? 'Analyzing...'
              : status === 'COMPLETED'
                ? 'Re-analyze photo'
                : 'Retry AI analysis'}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
