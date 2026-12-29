export function SkeletonLine({ width = '100%', height = '14px' }) {
  return (
    <span
      className="skeleton"
      style={{ width, height, display: 'block' }}
      aria-hidden="true"
    />
  );
}

export function SkeletonCardGrid({ count = 6 }) {
  return (
    <div className="items-grid" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-card">
          <div className="skeleton skeleton-card__media" />
          <div className="skeleton-card__body">
            <SkeletonLine width="35%" height="12px" />
            <SkeletonLine width="78%" height="18px" />
            <SkeletonLine width="58%" height="13px" />
            <SkeletonLine width="46%" height="13px" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonStatGrid({ count = 4 }) {
  const gridClass = count === 5 ? 'stats-grid stats-grid--five' : 'stats-grid';
  return (
    <div className={gridClass} aria-busy="true" aria-label="Loading summary">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="stat-card">
          <SkeletonLine width="55%" height="13px" />
          <SkeletonLine width="34%" height="30px" />
        </div>
      ))}
    </div>
  );
}
