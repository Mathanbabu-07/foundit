export default function Tabs({ tabs = [], activeKey, onChange, ariaLabel = 'View tabs' }) {
  return (
    <div className="ui-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            className={`ui-tab ${active ? 'ui-tab--active' : ''}`}
            onClick={() => onChange(tab.key)}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' ? (
              <span className="ui-tab__count">{tab.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
