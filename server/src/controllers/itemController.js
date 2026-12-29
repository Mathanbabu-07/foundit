import mongoose from 'mongoose';
import Claim from '../models/Claim.js';
import Item from '../models/Item.js';
import ItemContact from '../models/ItemContact.js';
import ItemSecret from '../models/ItemSecret.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import { analyzeItemImage } from '../services/geminiVisionService.js';
import {
  getMatchConfidenceLabel,
  isEmbeddingBusy,
  syncEmbeddingAndMatches,
} from '../services/matchingService.js';
import { createNotification } from '../services/notificationService.js';
import {
  deleteImageFromCloudinary,
  uploadImageBuffer,
} from '../services/uploadService.js';
import { ApiError } from '../utils/ApiError.js';
import { ACTIVE_CLAIM_STATUSES } from '../utils/claimStateMachine.js';
import { encryptText } from '../utils/encryption.js';
import {
  createItemSchema,
  listItemsQuerySchema,
  updateItemSchema,
  updateItemStatusSchema,
} from '../validators/itemValidator.js';

const activeAnalyses = new Set();

const formatZodIssues = (zodError) =>
  zodError.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureValidObjectId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid item identifier.');
  }
};

export const createItem = async (req, res, next) => {
  let uploadedAsset = null;
  let createdItem = null;

  try {
    const normalizedBody = {
      ...req.body,
      kind:
        typeof req.body?.kind === 'string'
          ? req.body.kind.trim().toUpperCase()
          : req.body?.kind,
    };

    const parsed = createItemSchema.safeParse(normalizedBody);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid item report data',
          formatZodIssues(parsed.error),
        ),
      );
    }

    if (!req.file) {
      return next(
        new ApiError(400, 'Please upload a JPEG, PNG, or WebP item photo.'),
      );
    }

    const {
      kind,
      title,
      category,
      description,
      location,
      reportedAt,
      privateDetail,
      contactEmail,
      contactPhone,
    } = parsed.data;

    // Upload image buffer to Cloudinary first
    uploadedAsset = await uploadImageBuffer(req.file, {
      folder: 'foundit/items',
    });

    // Prepare encrypted secret & contact info before writing DB documents
    // (never sent to Gemini Vision or embeddings)
    const encryptedSecret =
      kind === 'FOUND' ? encryptText(privateDetail) : null;

    let encryptedContact = null;
    if (kind === 'FOUND') {
      let resolvedEmail = contactEmail?.trim() || '';
      if (!resolvedEmail) {
        const owner = await User.findById(req.userId).select('email');
        resolvedEmail = owner?.email || '';
      }
      encryptedContact = {
        emailEncrypted: resolvedEmail ? encryptText(resolvedEmail) : null,
        phoneEncrypted: contactPhone?.trim()
          ? encryptText(contactPhone.trim())
          : null,
      };
    }

    // Run Gemini Vision analysis on the uploaded image buffer.
    // Failures must never block item report creation.
    let aiAttributes = null;
    let aiAnalysisStatus = 'PENDING';
    let aiAnalyzedAt = null;
    let aiModel = null;

    try {
      const analysis = await analyzeItemImage({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
      });
      aiAttributes = analysis.attributes;
      aiAnalysisStatus = 'COMPLETED';
      aiAnalyzedAt = new Date();
      aiModel = analysis.model;
    } catch (aiError) {
      console.error(
        'Gemini Vision analysis failed during item creation:',
        aiError.message,
      );
      aiAnalysisStatus = 'FAILED';
    }

    // Persist public item document (user's original description is preserved)
    createdItem = await Item.create({
      createdBy: req.userId,
      kind,
      title,
      category,
      description,
      imageUrl: uploadedAsset.imageUrl,
      cloudinaryPublicId: uploadedAsset.cloudinaryPublicId,
      location,
      reportedAt: new Date(reportedAt),
      status: 'OPEN',
      aiAttributes,
      aiAnalysisStatus,
      aiAnalyzedAt,
      aiModel,
    });

    // Store encrypted private detail and encrypted contact separately for FOUND reports
    if (encryptedSecret) {
      await ItemSecret.create({
        itemId: createdItem._id,
        ...encryptedSecret,
      });
    }

    if (encryptedContact) {
      await ItemContact.create({
        itemId: createdItem._id,
        ownerId: req.userId,
        emailEncrypted: encryptedContact.emailEncrypted,
        phoneEncrypted: encryptedContact.phoneEncrypted,
      });
    }

    // Generate semantic embedding and find candidate opposite-kind matches.
    // Embedding failures must never prevent item creation from succeeding.
    let matchesFound = 0;
    try {
      const syncResult = await syncEmbeddingAndMatches(createdItem._id);
      createdItem = syncResult.item;
      matchesFound = syncResult.matchesSaved || 0;
    } catch (embedError) {
      console.error(
        'Embedding/matching failed during item creation:',
        embedError.message,
      );
      createdItem = await Item.findById(createdItem._id);
    }

    await createdItem.populate('createdBy', 'name');

    return res.status(201).json({
      success: true,
      message:
        aiAnalysisStatus === 'COMPLETED'
          ? `${kind === 'LOST' ? 'Lost' : 'Found'} item report created with automatic item analysis.`
          : `${kind === 'LOST' ? 'Lost' : 'Found'} item report created. Photo analysis can be retried from the item page.`,
      data: {
        item: createdItem.toPublicJSON(),
        matchesFound,
      },
    });
  } catch (error) {
    // Roll back persisted DB documents and uploaded Cloudinary image on partial failure
    if (createdItem?._id) {
      try {
        await Promise.all([
          ItemSecret.deleteOne({ itemId: createdItem._id }),
          ItemContact.deleteOne({ itemId: createdItem._id }),
          Item.deleteOne({ _id: createdItem._id }),
        ]);
      } catch (cleanupErr) {
        console.error('Database rollback failed:', cleanupErr.message);
      }
    }

    if (uploadedAsset?.cloudinaryPublicId) {
      await deleteImageFromCloudinary(uploadedAsset.cloudinaryPublicId);
    }

    return next(error);
  }
};

export const updateItem = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const parsed = updateItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid update payload',
          formatZodIssues(parsed.error),
        ),
      );
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
      return next(new ApiError(404, 'Item report not found.'));
    }

    if (item.createdBy.toString() !== req.userId) {
      return next(
        new ApiError(403, 'Only the item owner can update this report.'),
      );
    }

    const { title, category, description, location, reportedAt } = parsed.data;
    const semanticFieldsChanged =
      (title !== undefined && title !== item.title) ||
      (category !== undefined && category !== item.category) ||
      (description !== undefined && description !== item.description) ||
      (location !== undefined && location !== item.location);

    if (title !== undefined) item.title = title;
    if (category !== undefined) item.category = category;
    if (description !== undefined) item.description = description;
    if (location !== undefined) item.location = location;
    if (reportedAt !== undefined) item.reportedAt = new Date(reportedAt);

    await item.save();

    let matchesFound = 0;
    let latestItem = item;
    if (semanticFieldsChanged && item.status === 'OPEN') {
      try {
        const syncResult = await syncEmbeddingAndMatches(item._id, {
          force: true,
        });
        latestItem = syncResult.item;
        matchesFound = syncResult.matchesSaved || 0;
      } catch (embedError) {
        console.error(
          `Embedding sync failed after update for item ${req.params.id}:`,
          embedError.message,
        );
      }
    }

    await latestItem.populate('createdBy', 'name');

    return res.status(200).json({
      success: true,
      message: 'Item report updated successfully.',
      data: {
        item: latestItem.toPublicJSON(),
        matchesFound,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const analyzeItem = async (req, res, next) => {
  const itemId = req.params.id;
  let lockAcquired = false;

  try {
    ensureValidObjectId(itemId);

    const item = await Item.findById(itemId).populate('createdBy', 'name');
    if (!item) {
      return next(new ApiError(404, 'Item report not found.'));
    }

    const ownerId =
      typeof item.createdBy === 'object' && item.createdBy?._id
        ? item.createdBy._id.toString()
        : item.createdBy?.toString();

    if (ownerId !== req.userId) {
      return next(
        new ApiError(403, 'Only the item owner can request photo analysis.'),
      );
    }

    if (activeAnalyses.has(itemId)) {
      return next(
        new ApiError(
          409,
          'Photo analysis is already in progress for this item. Please wait a moment.',
        ),
      );
    }

    activeAnalyses.add(itemId);
    lockAcquired = true;

    item.aiAnalysisStatus = 'PENDING';
    await item.save();

    try {
      const analysis = await analyzeItemImage({ imageUrl: item.imageUrl });
      item.aiAttributes = analysis.attributes;
      item.aiAnalysisStatus = 'COMPLETED';
      item.aiAnalyzedAt = new Date();
      item.aiModel = analysis.model;
      await item.save();

      // Keep semantic embedding and candidate matches aligned with updated AI attributes
      let matchesFound = 0;
      let latestItem = item;
      try {
        const syncResult = await syncEmbeddingAndMatches(item._id, {
          force: true,
        });
        latestItem = syncResult.item;
        matchesFound = syncResult.matchesSaved || 0;
        await latestItem.populate('createdBy', 'name');
      } catch (embedError) {
        console.error(
          `Embedding sync failed after re-analysis for item ${itemId}:`,
          embedError.message,
        );
        latestItem = await Item.findById(itemId).populate('createdBy', 'name');
      }

      return res.status(200).json({
        success: true,
        message: 'Photo analysis completed successfully.',
        data: {
          item: latestItem.toPublicJSON(),
          matchesFound,
        },
      });
    } catch (aiError) {
      console.error(
        `Gemini Vision re-analysis failed for item ${itemId}:`,
        aiError.message,
      );
      item.aiAnalysisStatus = 'FAILED';
      await item.save();

      return res.status(502).json({
        success: false,
        message:
          'Photo analysis could not be completed. Your item report is saved safely — please try again later.',
        data: {
          item: item.toPublicJSON(),
        },
      });
    }
  } catch (error) {
    return next(error);
  } finally {
    if (lockAcquired) {
      activeAnalyses.delete(itemId);
    }
  }
};

export const generateItemEmbedding = async (req, res, next) => {
  const itemId = req.params.id;

  try {
    ensureValidObjectId(itemId);

    const item = await Item.findById(itemId);
    if (!item) {
      return next(new ApiError(404, 'Item report not found.'));
    }

    if (item.createdBy.toString() !== req.userId) {
      return next(
        new ApiError(
          403,
          'Only the item owner can refresh matches for this report.',
        ),
      );
    }

    if (isEmbeddingBusy(itemId)) {
      return next(
        new ApiError(
          409,
          'Match generation is already in progress for this item.',
        ),
      );
    }

    const syncResult = await syncEmbeddingAndMatches(itemId, { force: true });
    await syncResult.item.populate('createdBy', 'name');

    return res.status(200).json({
      success: true,
      message: 'Matches refreshed successfully.',
      data: {
        item: syncResult.item.toPublicJSON(),
        matchesEvaluated: syncResult.matchesEvaluated,
        matchesFound: syncResult.matchesSaved,
      },
    });
  } catch (error) {
    if (error?.code === 'EMBEDDING_BUSY') {
      return next(new ApiError(409, error.message));
    }
    return next(error);
  }
};

export const getItems = async (req, res, next) => {
  try {
    const normalizedQuery = {
      ...req.query,
      kind:
        typeof req.query?.kind === 'string' && req.query.kind.trim()
          ? req.query.kind.trim().toUpperCase()
          : undefined,
      status:
        typeof req.query?.status === 'string' && req.query.status.trim()
          ? req.query.status.trim().toUpperCase()
          : undefined,
      category:
        typeof req.query?.category === 'string' && req.query.category.trim()
          ? req.query.category.trim()
          : undefined,
      location:
        typeof req.query?.location === 'string' && req.query.location.trim()
          ? req.query.location.trim()
          : undefined,
      search:
        typeof req.query?.search === 'string' && req.query.search.trim()
          ? req.query.search.trim()
          : undefined,
      exactTitle:
        typeof req.query?.exactTitle === 'string' && req.query.exactTitle.trim()
          ? req.query.exactTitle.trim()
          : undefined,
      dateFrom:
        typeof req.query?.dateFrom === 'string' && req.query.dateFrom.trim()
          ? req.query.dateFrom.trim()
          : undefined,
      dateTo:
        typeof req.query?.dateTo === 'string' && req.query.dateTo.trim()
          ? req.query.dateTo.trim()
          : undefined,
      sort:
        typeof req.query?.sort === 'string' && req.query.sort.trim()
          ? req.query.sort.trim().toLowerCase()
          : 'newest',
    };

    const parsed = listItemsQuerySchema.safeParse(normalizedQuery);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid query parameters',
          formatZodIssues(parsed.error),
        ),
      );
    }

    const {
      kind,
      category,
      status,
      location,
      search,
      exactTitle,
      dateFrom,
      dateTo,
      sort,
      page,
      limit,
    } = parsed.data;
    const filter = {};

    if (kind) filter.kind = kind;
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (location) {
      filter.location = { $regex: escapeRegex(location), $options: 'i' };
    }

    if (exactTitle) {
      filter.title = {
        $regex: `^${escapeRegex(exactTitle)}$`,
        $options: 'i',
      };
    } else if (search) {
      const pattern = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [
        { title: pattern },
        { description: pattern },
        { location: pattern },
        { category: pattern },
      ];
    }

    if (dateFrom || dateTo) {
      filter.reportedAt = {};
      if (dateFrom) {
        const start = new Date(dateFrom);
        start.setHours(0, 0, 0, 0);
        filter.reportedAt.$gte = start;
      }
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        filter.reportedAt.$lte = end;
      }
    }

    const sortSpec =
      sort === 'oldest'
        ? { reportedAt: 1, createdAt: 1 }
        : { reportedAt: -1, createdAt: -1 };

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Item.find(filter)
        .populate('createdBy', 'name')
        .sort(sortSpec)
        .skip(skip)
        .limit(limit),
      Item.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      data: {
        items: items.map((item) => item.toPublicJSON()),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Return Found items matched to the authenticated user's OPEN Lost reports.
 * Public item data only — never returns private details or contact info.
 */
export const getRecommendedFoundItems = async (req, res, next) => {
  try {
    const limit = Math.min(
      20,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 6),
    );

    const matches = await Match.find({
      lostUserId: req.userId,
      status: { $in: ['CANDIDATE', 'ACCEPTED'] },
    })
      .populate({
        path: 'lostItemId',
        populate: { path: 'createdBy', select: 'name' },
      })
      .populate({
        path: 'foundItemId',
        populate: { path: 'createdBy', select: 'name' },
      })
      .sort({ similarityScore: -1, 'matchSignals.rankingScore': -1, createdAt: -1 })
      .limit(40);

    const seenFoundIds = new Set();
    const recommendations = [];

    for (const match of matches) {
      const lostItem = match.lostItemId;
      const foundItem = match.foundItemId;

      if (!lostItem || !foundItem) continue;
      if (lostItem.status !== 'OPEN' || foundItem.status !== 'OPEN') continue;
      if (foundItem.createdBy?._id?.toString() === req.userId) continue;

      const foundId = foundItem._id.toString();
      if (seenFoundIds.has(foundId)) continue;
      seenFoundIds.add(foundId);

      const reasons = [];
      if (match.matchSignals?.categoryOverlap) reasons.push('Matching category');
      if (match.matchSignals?.locationOverlap) reasons.push('Similar location');
      if (reasons.length === 0) reasons.push('Similar item description');

      recommendations.push({
        matchId: match._id.toString(),
        similarityScore: match.similarityScore,
        confidenceLabel: getMatchConfidenceLabel(match.similarityScore),
        reason: reasons.join(' · '),
        lostItem: lostItem.toPublicJSON(),
        foundItem: foundItem.toPublicJSON(),
      });

      if (recommendations.length >= limit) break;
    }

    return res.status(200).json({
      success: true,
      data: { recommendations },
    });
  } catch (error) {
    return next(error);
  }
};

export const getItemById = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const item = await Item.findById(req.params.id).populate(
      'createdBy',
      'name',
    );

    if (!item) {
      return next(new ApiError(404, 'Item report not found.'));
    }

    return res.status(200).json({
      success: true,
      data: {
        item: item.toPublicJSON(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyItems = async (req, res, next) => {
  try {
    const items = await Item.find({ createdBy: req.userId })
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 });

    const stats = items.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.kind === 'LOST') acc.lost += 1;
        if (item.kind === 'FOUND') acc.found += 1;
        if (item.status === 'RETURNED') acc.returned += 1;
        if (item.status === 'CLAIM_PENDING') acc.claimPending += 1;
        if (item.status === 'OPEN') acc.open += 1;
        return acc;
      },
      { total: 0, lost: 0, found: 0, returned: 0, claimPending: 0, open: 0 },
    );

    return res.status(200).json({
      success: true,
      data: {
        items: items.map((item) => item.toPublicJSON()),
        stats,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateItemStatus = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const parsed = updateItemStatusSchema.safeParse({
      status:
        typeof req.body?.status === 'string'
          ? req.body.status.trim().toUpperCase()
          : req.body?.status,
    });

    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid status update',
          formatZodIssues(parsed.error),
        ),
      );
    }

    const item = await Item.findById(req.params.id);
    if (!item) {
      return next(new ApiError(404, 'Item report not found.'));
    }

    if (item.createdBy.toString() !== req.userId) {
      return next(
        new ApiError(403, 'You are not allowed to update this item report.'),
      );
    }

    item.status = parsed.data.status;
    await item.save();

    if (item.status === 'RETURNED') {
      await Match.updateMany(
        {
          $or: [{ lostItemId: item._id }, { foundItemId: item._id }],
          status: { $in: ['CANDIDATE', 'ACCEPTED'] },
        },
        { $set: { status: 'CLOSED' } },
      );

      // Cancel any other active claims on this found item and notify claimants
      if (item.kind === 'FOUND') {
        const competingClaims = await Claim.find({
          foundItemId: item._id,
          claimStatus: { $in: ACTIVE_CLAIM_STATUSES },
        });

        for (const claim of competingClaims) {
          claim.claimStatus = 'CANCELLED';
          await claim.save();

          await createNotification({
            recipientId: claim.claimantId,
            senderId: req.userId,
            type: 'CLAIM_CLOSED_ITEM_RETURNED',
            title: 'Item marked as returned',
            message: `The found item "${item.title}" has been marked as returned, so your claim was closed.`,
            relatedItemId: item._id,
            relatedClaimId: claim._id,
            dedupeKey: `claim_closed:${claim._id.toString()}`,
          });
        }
      }
    }

    await item.populate('createdBy', 'name');

    return res.status(200).json({
      success: true,
      message: `Item marked as ${item.status.replace('_', ' ').toLowerCase()}.`,
      data: {
        item: item.toPublicJSON(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteItem = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id);

    const item = await Item.findById(req.params.id);
    if (!item) {
      return next(new ApiError(404, 'Item report not found.'));
    }

    if (item.createdBy.toString() !== req.userId) {
      return next(
        new ApiError(403, 'You are not allowed to delete this item report.'),
      );
    }

    const publicId = item.cloudinaryPublicId;

    // Gather optional claim photo public IDs when deleting a Found item
    let claimPublicIds = [];
    if (item.kind === 'FOUND') {
      const relatedClaims = await Claim.find({ foundItemId: item._id }).select(
        'claimantCloudinaryPublicId',
      );
      claimPublicIds = relatedClaims
        .map((c) => c.claimantCloudinaryPublicId)
        .filter(Boolean);
    }

    // Delete encrypted private detail, contact record, matches, claims, and item document
    await Promise.all([
      ItemSecret.deleteOne({ itemId: item._id }),
      ItemContact.deleteOne({ itemId: item._id }),
      Match.deleteMany({
        $or: [{ lostItemId: item._id }, { foundItemId: item._id }],
      }),
      item.kind === 'FOUND'
        ? Claim.deleteMany({ foundItemId: item._id })
        : Claim.updateMany(
            { lostItemId: item._id },
            { $set: { lostItemId: null, matchId: null } },
          ),
    ]);
    await Item.deleteOne({ _id: item._id });

    // Clean up Cloudinary assets safely
    const cloudCleanup = await deleteImageFromCloudinary(publicId);
    for (const claimPublicId of claimPublicIds) {
      await deleteImageFromCloudinary(claimPublicId);
    }

    return res.status(200).json({
      success: true,
      message: 'Item report deleted successfully.',
      data: {
        deletedItemId: item._id.toString(),
        imageDeleted: Boolean(cloudCleanup.deleted),
      },
    });
  } catch (error) {
    return next(error);
  }
};
