import Button from './Button.jsx';
import { SparkIcon } from './Icons.jsx';
import Badge from './ui/Badge.jsx';

const STATUS_META = {
  COMPLETED: { label: 'Analysis completed', tone: 'teal' },
  PENDING: { label: 'Analyzing image', tone: 'amber' },
  FAILED: { label: 'Analysis unavailable', tone: 'neutral' },
};

export default function AiAttributesPanel({
  item,
  isOwner = false,
  isAnalyzing = false,
  onRetry,
}) {
  if (!item) return null;

  const status = item.aiAnalysisStatus || 'PENDING';
  const statusMeta = STATUS_META[status] || STATUS_META.PENDING;
  const attrs = item.aiAttributes;
  const hasAttrs = Boolean(attrs && attrs.description);

  return (
    <section className="ai-panel" aria-label="AI-identified details">
      <div className="ai-panel__header">
        <div className="ai-panel__title-group">
          <span className="ai-panel__icon" aria-hidden="true">
            <SparkIcon size={15} />
          </span>
          <h2 className="ai-panel__title">AI-identified details</h2>
        </div>

        <Badge tone={isAnalyzing ? 'amber' : statusMeta.tone}>
          {isAnalyzing ? 'Analyzing image' : statusMeta.label}
        </Badge>
      </div>

      {isAnalyzing ? (
        <div className="ai-panel__loading" aria-live="polite">
          <span className="spinner spinner--dark" aria-hidden="true" />
          <span>Analyzing image for helpful details...</span>
        </div>
      ) : hasAttrs ? (
        <>
          <p className="ai-panel__description">{attrs.description}</p>

          <dl className="ai-grid">
            <div>
              <dt className="detail-meta__label">Identified item</dt>
              <dd className="detail-meta__value">{attrs.itemType || 'Not identified'}</dd>
            </div>
            <div>
              <dt className="detail-meta__label">Category</dt>
              <dd className="detail-meta__value">{attrs.category || 'Not identified'}</dd>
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
                {Array.isArray(attrs.color) && attrs.color.length > 0
                  ? attrs.color.join(', ')
                  : 'Not clearly visible'}
              </dd>
            </div>
          </dl>

          {Array.isArray(attrs.specialMarks) && attrs.specialMarks.length > 0 ? (
            <div>
              <span className="detail-meta__label">Visible features</span>
              <ul className="feature-bullets">
                {attrs.specialMarks.map((mark) => (
                  <li key={mark}>{mark}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : (
        <p className="ai-panel__empty">
          {status === 'FAILED'
            ? 'AI analysis is temporarily unavailable. Your report is still saved.'
            : 'Image analysis is waiting to run for this report.'}
        </p>
      )}

      <p className="ai-disclaimer">
        AI-generated information may not always be accurate.
      </p>

      {isOwner && typeof onRetry === 'function' ? (
        <div>
          <Button
            variant="outline"
            size="sm"
            disabled={isAnalyzing}
            onClick={onRetry}
          >
            {isAnalyzing
              ? 'Analyzing...'
              : status === 'COMPLETED'
                ? 'Run analysis again'
                : 'Retry analysis'}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
