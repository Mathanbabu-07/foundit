import { Link } from 'react-router-dom';
import { formatItemDate } from '../constants/items.js';
import { CalendarIcon, PinIcon } from './Icons.jsx';

export default function ItemCard({ item, footer }) {
  const isLost = item.kind === 'LOST';
  const isReturned = item.status === 'RETURNED';

  return (
    <article className="item-card">
      <Link to={`/items/${item.id}`} className="item-card__media">
        <img
          src={item.imageUrl}
          alt={item.title}
          className="item-card__img"
          loading="lazy"
        />
        <div className="item-card__overlay-badges">
          <span
            className={`item-badge ${isLost ? 'item-badge--lost' : 'item-badge--found'}`}
          >
            {isLost ? 'Lost' : 'Found'}
          </span>
          <span
            className={`item-badge ${isReturned ? 'item-badge--returned' : 'item-badge--open'}`}
          >
            {isReturned ? 'Returned' : 'Open'}
          </span>
        </div>
      </Link>

      <div className="item-card__body">
        <span className="item-card__category">{item.category}</span>
        <Link to={`/items/${item.id}`} className="item-card__title">
          {item.title}
        </Link>

        <div className="item-card__meta">
          <div className="item-card__meta-row">
            <PinIcon size={15} />
            <span>{item.location}</span>
          </div>
          <div className="item-card__meta-row">
            <CalendarIcon size={14} />
            <span>
              {isLost ? 'Lost' : 'Found'} {formatItemDate(item.reportedAt)}
            </span>
          </div>
        </div>
      </div>

      {footer ? <div className="item-card__footer">{footer}</div> : null}
    </article>
  );
}
