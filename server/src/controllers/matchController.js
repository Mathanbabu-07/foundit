import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import Match from '../models/Match.js';
import {
  backfillEmbeddings,
  getMatchConfidenceLabel,
} from '../services/matchingService.js';
import { ApiError } from '../utils/ApiError.js';

const updateMatchStatusSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED', 'CLOSED', 'CANDIDATE'], {
    errorMap: () => ({
      message: 'Status must be ACCEPTED, REJECTED, CLOSED, or CANDIDATE.',
    }),
  }),
});

const listMatchesQuerySchema = z.object({
  status: z.enum(['CANDIDATE', 'ACCEPTED', 'REJECTED', 'CLOSED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const ensureValidObjectId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid match identifier.');
  }
};

const formatMatchForUser = (match, currentUserId) => {
  const isLostOwner = match.lostUserId.toString() === currentUserId;
  const lostItem =
    match.lostItemId && typeof match.lostItemId.toPublicJSON === 'function'
      ? match.lostItemId.toPublicJSON()
      : null;
  const foundItem =
    match.foundItemId && typeof match.foundItemId.toPublicJSON === 'function'
      ? match.foundItemId.toPublicJSON()
      : null;

  const myItem = isLostOwner ? lostItem : foundItem;
  const matchedItem = isLostOwner ? foundItem : lostItem;

  return {
    id: match._id.toString(),
    role: isLostOwner ? 'LOST_OWNER' : 'FOUND_REPORTER',
    similarityScore: match.similarityScore,
    confidenceLabel: getMatchConfidenceLabel(match.similarityScore),
    threshold: env.matching.threshold,
    status: match.status,
    matchSignals: {
      categoryOverlap: Boolean(match.matchSignals?.categoryOverlap),
      locationOverlap: Boolean(match.matchSignals?.locationOverlap),
      rankingScore:
        typeof match.matchSignals?.rankingScore === 'number'
          ? match.matchSignals.rankingScore
          : match.similarityScore,
    },
    myItem,
    matchedItem,
    createdAt: match.createdAt,
    updatedAt: match.updatedAt,
  };
};

export const getMatches = async (req, res, next) => {
  try {
    const normalizedQuery = {
      ...req.query,
      status:
        typeof req.query?.status === 'string' && req.query.status.trim()
          ? req.query.status.trim().toUpperCase()
          : undefined,
    };

    const parsed = listMatchesQuerySchema.safeParse(normalizedQuery);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid query parameters.',
        ),
      );
    }

    const { status, page, limit } = parsed.data;
    const filter = {
      $or: [{ lostUserId: req.userId }, { foundUserId: req.userId }],
    };

    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [matches, total] = await Promise.all([
      Match.find(filter)
        .populate({
          path: 'lostItemId',
          populate: { path: 'createdBy', select: 'name' },
        })
        .populate({
          path: 'foundItemId',
          populate: { path: 'createdBy', select: 'name' },
        })
        .sort({ similarityScore: -1, 'matchSignals.rankingScore': -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Match.countDocuments(filter),
    ]);

    const activeOnly = req.query.activeOnly === 'true';
    const validMatches = matches.filter((match) => {
      if (!match.lostItemId || !match.foundItemId) return false;
      if (activeOnly) {
        return (
          match.lostItemId.status === 'OPEN' &&
          match.foundItemId.status === 'OPEN'
        );
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      data: {
        matches: validMatches.map((match) =>
          formatMatchForUser(match, req.userId),
        ),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
        threshold: env.matching.threshold,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMatchById = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const match = await Match.findById(req.params.id)
      .populate({
        path: 'lostItemId',
        populate: { path: 'createdBy', select: 'name' },
      })
      .populate({
        path: 'foundItemId',
        populate: { path: 'createdBy', select: 'name' },
      });

    if (!match) {
      return next(new ApiError(404, 'Match not found.'));
    }

    const isParticipant =
      match.lostUserId.toString() === req.userId ||
      match.foundUserId.toString() === req.userId;

    if (!isParticipant) {
      return next(
        new ApiError(403, 'You are not authorized to view this match.'),
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        match: formatMatchForUser(match, req.userId),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMatchStatus = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const parsed = updateMatchStatusSchema.safeParse({
      status:
        typeof req.body?.status === 'string'
          ? req.body.status.trim().toUpperCase()
          : req.body?.status,
    });

    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid match status.',
        ),
      );
    }

    const match = await Match.findById(req.params.id)
      .populate({
        path: 'lostItemId',
        populate: { path: 'createdBy', select: 'name' },
      })
      .populate({
        path: 'foundItemId',
        populate: { path: 'createdBy', select: 'name' },
      });

    if (!match) {
      return next(new ApiError(404, 'Match not found.'));
    }

    const isParticipant =
      match.lostUserId.toString() === req.userId ||
      match.foundUserId.toString() === req.userId;

    if (!isParticipant) {
      return next(
        new ApiError(403, 'You are not authorized to update this match.'),
      );
    }

    // Do NOT automatically mark items as RETURNED when a match is accepted.
    match.status = parsed.data.status;
    await match.save();

    return res.status(200).json({
      success: true,
      message: `Match marked as ${match.status}.`,
      data: {
        match: formatMatchForUser(match, req.userId),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const runBackfill = async (req, res, next) => {
  try {
    if (env.nodeEnv === 'production') {
      return next(
        new ApiError(
          403,
          'Backfill endpoint is restricted to non-production environments. Use the CLI script instead.',
        ),
      );
    }

    const force = Boolean(req.body?.force);
    const limit = req.body?.limit;
    const batchSize = req.body?.batchSize;
    const delayMs = req.body?.delayMs;

    const summary = await backfillEmbeddings({
      force,
      limit,
      batchSize,
      delayMs,
    });

    return res.status(200).json({
      success: true,
      message: 'Embedding backfill completed.',
      data: summary,
    });
  } catch (error) {
    return next(error);
  }
};
