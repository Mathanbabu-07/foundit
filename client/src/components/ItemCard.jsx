import { Link } from 'react-router-dom';
import { formatItemDate } from '../constants/items.js';
import { getItemStatusMeta } from '../constants/status.js';
import { CalendarIcon, PinIcon } from './Icons.jsx';
import Badge from './ui/Badge.jsx';

export default function ItemCard({ item, footer }) {
  const isLost = item.kind === 'LOST';
  const statusMeta = getItemStatusMeta(item.status);

  return (
    <article className="item-card">
      <Link to={`/items/${item.id}`} className="item-card__media">
        <img
          src={item.imageUrl}
          alt={item.title}
          className="item-card__img"
          loading="lazy"
        />
      </Link>

      <div className="item-card__body">
        <div className="item-card__top-row">
          <Badge tone={isLost ? 'blue' : 'teal'}>
            {isLost ? 'Lost' : 'Found'}
          </Badge>
          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
        </div>

        <Link to={`/items/${item.id}`} className="item-card__title">
          {item.title}
        </Link>

        <span className="item-card__category">{item.category}</span>

        <div className="item-card__meta">
          <div className="item-card__meta-row">
            <PinIcon size={14} />
            <span>{item.location}</span>
          </div>
          <div className="item-card__meta-row">
            <CalendarIcon size={14} />
            <span>{formatItemDate(item.reportedAt)}</span>
          </div>
        </div>
      </div>

      <div className="item-card__footer">
        {footer || (
          <Link to={`/items/${item.id}`} className="item-card__cta">
            View details
          </Link>
        )}
      </div>
    </article>
  );
}
