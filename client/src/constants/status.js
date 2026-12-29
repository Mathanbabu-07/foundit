export const getItemStatusMeta = (status) => {
  switch (status) {
    case 'RETURNED':
      return { label: 'Returned', tone: 'navy' };
    case 'CLAIM_PENDING':
      return { label: 'Claim pending', tone: 'amber' };
    default:
      return { label: 'Open', tone: 'neutral' };
  }
};

export const getClaimStatusMeta = (status) => {
  switch (status) {
    case 'UNDER_REVIEW':
      return { label: 'Under review', tone: 'blue' };
    case 'PRELIMINARILY_ACCEPTED':
      return { label: 'Accepted', tone: 'teal' };
    case 'QUESTION_PENDING':
      return { label: 'Question ready', tone: 'amber' };
    case 'ANSWER_SUBMITTED':
      return { label: 'Answer submitted', tone: 'blue' };
    case 'MANUAL_REVIEW':
      return { label: 'Needs review', tone: 'amber' };
    case 'FINAL_APPROVED':
      return { label: 'Approved', tone: 'teal' };
    case 'RETURNED':
      return { label: 'Returned', tone: 'navy' };
    case 'REJECTED':
      return { label: 'Declined', tone: 'danger' };
    case 'CANCELLED':
      return { label: 'Closed', tone: 'neutral' };
    default:
      return { label: 'Under review', tone: 'blue' };
  }
};

export const getNotificationDestination = (notification) => {
  if (notification?.relatedClaimId) {
    return `/claims/${notification.relatedClaimId}`;
  }
  if (notification?.relatedMatchId) {
    return `/matches/${notification.relatedMatchId}`;
  }
  if (notification?.relatedItemId) {
    return `/items/${notification.relatedItemId}`;
  }
  return '/notifications';
};

export const formatRelativeTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};
