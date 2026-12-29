import { env } from '../config/env.js';
import Item from '../models/Item.js';
import Match from '../models/Match.js';
import { buildItemEmbeddingText } from '../utils/buildItemEmbeddingText.js';
import { cosineSimilarity } from '../utils/cosineSimilarity.js';
import { generateEmbedding } from './geminiEmbeddingService.js';
import { createNotification } from './notificationService.js';

const CANDIDATE_BATCH_SIZE = 100;
const CATEGORY_BONUS = 0.04;
const LOCATION_BONUS = 0.03;

const activeEmbeddings = new Set();

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'near',
  'at',
  'in',
  'on',
  'of',
  'to',
  'by',
  'with',
  'from',
]);

const tokenize = (text) => {
  if (typeof text !== 'string') return new Set();
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 3 && !STOP_WORDS.has(token)),
  );
};

const hasLocationOverlap = (locationA, locationB) => {
  const tokensA = tokenize(locationA);
  const tokensB = tokenize(locationB);
  if (tokensA.size === 0 || tokensB.size === 0) return false;
  for (const token of tokensA) {
    if (tokensB.has(token)) return true;
  }
  return false;
};

const roundScore = (score) => Math.round(score * 10000) / 10000;

export const computeMatchSignals = (sourceItem, candidateItem, similarityScore) => {
  const categoryOverlap =
    Boolean(sourceItem.category && candidateItem.category) &&
    sourceItem.category.trim().toLowerCase() ===
      candidateItem.category.trim().toLowerCase();

  const locationOverlap = hasLocationOverlap(
    sourceItem.location,
    candidateItem.location,
  );

  // Supplementary ranking score only; similarityScore stays pure cosine similarity
  const rankingScore = roundScore(
    similarityScore +
      (categoryOverlap ? CATEGORY_BONUS : 0) +
      (locationOverlap ? LOCATION_BONUS : 0),
  );

  return { categoryOverlap, locationOverlap, rankingScore };
};

export const getMatchConfidenceLabel = (score) => {
  if (score >= 0.8) return 'Strong potential match';
  if (score >= env.matching.threshold) return 'Possible match';
  return 'Low similarity';
};

export const isEmbeddingBusy = (itemId) => activeEmbeddings.has(String(itemId));

/**
 * Generate and store the semantic embedding for an Item.
 * Skips API call if already COMPLETED with the same model and dimensions
 * unless `force` is true. Never throws on missing item? Throws ApiError/Error for callers to handle.
 */
export const generateAndSaveEmbedding = async (itemId, { force = false } = {}) => {
  const idKey = String(itemId);
  if (activeEmbeddings.has(idKey)) {
    const busyErr = new Error('Embedding generation is already in progress for this item.');
    busyErr.code = 'EMBEDDING_BUSY';
    throw busyErr;
  }

  activeEmbeddings.add(idKey);
  try {
    const item = await Item.findById(itemId).select('+embedding');
    if (!item) {
      throw new Error('Item report not found.');
    }

    const expectedModel = env.gemini.embeddingModel;
    const expectedDims = env.gemini.embeddingDimensions;

    if (
      !force &&
      item.embeddingStatus === 'COMPLETED' &&
      item.embeddingModel === expectedModel &&
      item.embeddingDimensions === expectedDims &&
      Array.isArray(item.embedding) &&
      item.embedding.length === expectedDims
    ) {
      return { item, skipped: true };
    }

    item.embeddingStatus = 'PENDING';
    await item.save();

    const text = buildItemEmbeddingText(item);
    if (!text) {
      item.embeddingStatus = 'FAILED';
      await item.save();
      throw new Error('Insufficient item text to generate embedding.');
    }

    try {
      const result = await generateEmbedding(text);
      item.embedding = result.embedding;
      item.embeddingModel = result.model;
      item.embeddingDimensions = result.dimensions;
      item.embeddingStatus = 'COMPLETED';
      item.embeddedAt = new Date();
      await item.save();

      return { item, skipped: false };
    } catch (error) {
      console.error(
        `[Matching] Embedding failed for item ${idKey}:`,
        error.message,
      );
      item.embeddingStatus = 'FAILED';
      await item.save();
      throw error;
    }
  } finally {
    activeEmbeddings.delete(idKey);
  }
};

/**
 * Find qualifying opposite-kind OPEN items from other users and upsert
 * non-duplicate Match candidate records without overwriting reviewed decisions.
 */
export const findAndSaveMatchesForItem = async (itemOrId) => {
  const sourceItem =
    itemOrId && typeof itemOrId === 'object' && Array.isArray(itemOrId.embedding)
      ? itemOrId
      : await Item.findById(itemOrId).select('+embedding');

  if (!sourceItem) {
    return { matchesEvaluated: 0, matchesSaved: 0 };
  }

  // Only OPEN items with completed embeddings participate in matching
  if (
    sourceItem.status !== 'OPEN' ||
    sourceItem.embeddingStatus !== 'COMPLETED' ||
    !Array.isArray(sourceItem.embedding) ||
    sourceItem.embedding.length === 0
  ) {
    return { matchesEvaluated: 0, matchesSaved: 0 };
  }

  const oppositeKind = sourceItem.kind === 'LOST' ? 'FOUND' : 'LOST';
  const threshold = env.matching.threshold;

  const candidateFilter = {
    _id: { $ne: sourceItem._id },
    kind: oppositeKind,
    status: 'OPEN',
    createdBy: { $ne: sourceItem.createdBy },
    embeddingStatus: 'COMPLETED',
    embeddingModel: sourceItem.embeddingModel,
    embeddingDimensions: sourceItem.embeddingDimensions,
  };

  let skip = 0;
  let matchesEvaluated = 0;
  let matchesSaved = 0;

  while (true) {
    const batch = await Item.find(candidateFilter)
      .select('+embedding createdBy kind title category location status embeddingModel embeddingDimensions')
      .sort({ reportedAt: -1 })
      .skip(skip)
      .limit(CANDIDATE_BATCH_SIZE);

    if (batch.length === 0) break;

    for (const candidate of batch) {
      if (
        !Array.isArray(candidate.embedding) ||
        candidate.embedding.length !== sourceItem.embedding.length
      ) {
        continue;
      }

      matchesEvaluated += 1;
      const rawScore = cosineSimilarity(
        sourceItem.embedding,
        candidate.embedding,
      );
      const similarityScore = roundScore(rawScore);

      if (similarityScore < threshold) {
        continue;
      }

      const isSourceLost = sourceItem.kind === 'LOST';
      const lostItem = isSourceLost ? sourceItem : candidate;
      const foundItem = isSourceLost ? candidate : sourceItem;

      // Extra safety guard against invalid pairs
      if (
        lostItem._id.toString() === foundItem._id.toString() ||
        lostItem.createdBy.toString() === foundItem.createdBy.toString()
      ) {
        continue;
      }

      const matchSignals = computeMatchSignals(
        sourceItem,
        candidate,
        similarityScore,
      );

      // Upsert prevents duplicates while preserving existing ACCEPTED/REJECTED/CLOSED status
      const existing = await Match.findOne({
        lostItemId: lostItem._id,
        foundItemId: foundItem._id,
      });

      if (existing) {
        existing.similarityScore = similarityScore;
        existing.matchSignals = matchSignals;
        await existing.save();
      } else {
        try {
          const createdMatch = await Match.create({
            lostItemId: lostItem._id,
            foundItemId: foundItem._id,
            lostUserId: lostItem.createdBy,
            foundUserId: foundItem.createdBy,
            similarityScore,
            status: 'CANDIDATE',
            matchSignals,
          });
          matchesSaved += 1;

          // Notify the Lost report owner about the new recommendation
          await createNotification({
            recipientId: lostItem.createdBy,
            senderId: foundItem.createdBy,
            type: 'MATCH_FOUND',
            title: 'New potential match found',
            message: `A found report may match your lost item "${lostItem.title || 'report'}".`,
            relatedItemId: foundItem._id,
            relatedMatchId: createdMatch._id,
            dedupeKey: `match_found:${createdMatch._id.toString()}`,
          });
        } catch (err) {
          // Safe guard if a concurrent request created the same pair first
          if (err?.code !== 11000) {
            throw err;
          }
        }
      }
    }

    if (batch.length < CANDIDATE_BATCH_SIZE) break;
    skip += CANDIDATE_BATCH_SIZE;
  }

  return { matchesEvaluated, matchesSaved };
};

export const syncEmbeddingAndMatches = async (itemId, { force = false } = {}) => {
  const { item, skipped } = await generateAndSaveEmbedding(itemId, { force });
  const matchResult = await findAndSaveMatchesForItem(item);
  return { item, skipped, ...matchResult };
};

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Safely backfill embeddings and candidate matches for existing OPEN items
 * in bounded batches while respecting Gemini API rate limits.
 */
export const backfillEmbeddings = async ({
  batchSize = 10,
  delayMs = 300,
  limit = 50,
  force = false,
} = {}) => {
  const safeBatchSize = Math.max(1, Math.min(25, Number(batchSize) || 10));
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
  const safeDelay = Math.max(0, Math.min(5000, Number(delayMs) || 300));

  const query = { status: 'OPEN' };
  const items = await Item.find(query)
    .sort({ createdAt: 1 })
    .limit(safeLimit);

  const summary = {
    scanned: items.length,
    processed: 0,
    skipped: 0,
    failed: 0,
    matchesEvaluated: 0,
    matchesSaved: 0,
    errors: [],
  };

  for (let i = 0; i < items.length; i += safeBatchSize) {
    const chunk = items.slice(i, i + safeBatchSize);

    for (const item of chunk) {
      try {
        const res = await syncEmbeddingAndMatches(item._id, { force });
        if (res.skipped) {
          summary.skipped += 1;
        } else {
          summary.processed += 1;
        }
        summary.matchesEvaluated += res.matchesEvaluated;
        summary.matchesSaved += res.matchesSaved;
      } catch (error) {
        summary.failed += 1;
        summary.errors.push({
          itemId: item._id.toString(),
          title: item.title,
          reason: error.message,
        });
      }

      if (safeDelay > 0 && i < items.length) {
        await pause(safeDelay);
      }
    }
  }

  return summary;
};
