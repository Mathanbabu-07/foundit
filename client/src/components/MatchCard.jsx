import { Link } from 'react-router-dom';
import { formatItemDate } from '../constants/items.js';
import { CalendarIcon, PinIcon } from './Icons.jsx';
import Badge from './ui/Badge.jsx';

export const getFriendlyMatchLabel = (score) => {
  if (score >= 0.8) return { label: 'Strong potential match', tone: 'teal' };
  if (score >= 0.65) return { label: 'Possible match', tone: 'blue' };
  return { label: 'Needs review', tone: 'neutral' };
};

export const getMatchStatusMeta = (status) => {
  if (status === 'ACCEPTED') return { label: 'Accepted', tone: 'teal' };
  if (status === 'REJECTED') return { label: 'Dismissed', tone: 'danger' };
  if (status === 'CLOSED') return { label: 'Reviewed', tone: 'navy' };
  return { label: 'New match', tone: 'neutral' };
};

export default function MatchCard({ match, compact = false }) {
  const matched = match.matchedItem;
  const mine = match.myItem;
  if (!matched) return null;

  const isLost = matched.kind === 'LOST';
  const confidence = getFriendlyMatchLabel(match.similarityScore ?? 0);
  const statusMeta = getMatchStatusMeta(match.status);
  const matchPercent = Math.round(
    Math.max(0, Math.min(1, Number(match.similarityScore ?? 0))) * 100,
  );

  return (
    <article className="item-card">
      <Link to={`/matches/${match.id}`} className="item-card__media">
        <img
          src={matched.imageUrl}
          alt={matched.title}
          className="item-card__img"
          loading="lazy"
        />
      </Link>

      <div className="item-card__body">
        <div className="item-card__top-row">
          <Badge tone={confidence.tone}>{confidence.label}</Badge>
          <span className="match-indicator" title="Similarity score, not proof of ownership">
            {matchPercent}/100 similarity
          </span>
        </div>

        <Link to={`/matches/${match.id}`} className="item-card__title">
          {matched.title}
        </Link>

        {!compact && mine ? (
          <p className="match-pair-note">
            Compared with your {mine.kind === 'LOST' ? 'lost' : 'found'} report:{' '}
            <strong>{mine.title}</strong>
          </p>
        ) : null}

        <div className="item-card__meta">
          <div className="item-card__meta-row">
            <PinIcon size={14} />
            <span>{matched.location}</span>
          </div>
          <div className="item-card__meta-row">
            <CalendarIcon size={14} />
            <span>
              {isLost ? 'Lost' : 'Found'} {formatItemDate(matched.reportedAt)}
            </span>
          </div>
        </div>
      </div>

      <div className="item-card__footer">
        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
        <Link to={`/matches/${match.id}`} className="item-card__cta">
          View match details
        </Link>
      </div>
    </article>
  );
}
