import Notification from '../models/Notification.js';

/**
 * Create a persistent in-app notification safely.
 * Deduplicates via `dedupeKey` and never throws into callers so a notification
 * error never rolls back claims, reports, or matches.
 */
export const createNotification = async ({
  recipientId,
  senderId = null,
  type,
  title,
  message,
  relatedItemId = null,
  relatedClaimId = null,
  relatedMatchId = null,
  dedupeKey,
}) => {
  if (!recipientId || !type || !title || !message) {
    return null;
  }

  try {
    const doc = await Notification.create({
      recipientId,
      senderId,
      type,
      title,
      message,
      relatedItemId,
      relatedClaimId,
      relatedMatchId,
      dedupeKey,
    });
    return doc;
  } catch (error) {
    // Suppress duplicate event notifications silently
    if (error?.code === 11000) {
      return null;
    }
    console.error(`[Notification] Failed to create ${type}:`, error.message);
    return null;
  }
};
