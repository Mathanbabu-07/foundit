import mongoose from 'mongoose';
import Item from '../models/Item.js';
import ItemSecret from '../models/ItemSecret.js';
import { analyzeItemImage } from '../services/geminiVisionService.js';
import {
  deleteImageFromCloudinary,
  uploadImageBuffer,
} from '../services/uploadService.js';
import { ApiError } from '../utils/ApiError.js';
import { encryptText } from '../utils/encryption.js';
import {
  createItemSchema,
  listItemsQuerySchema,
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

    const { kind, title, category, description, location, reportedAt, privateDetail } =
      parsed.data;

    // Upload image buffer to Cloudinary first
    uploadedAsset = await uploadImageBuffer(req.file);

    // Prepare encrypted secret before writing DB documents for FOUND reports
    // (never sent to Gemini Vision)
    const encryptedSecret =
      kind === 'FOUND' ? encryptText(privateDetail) : null;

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
      console.error('Gemini Vision analysis failed during item creation:', aiError.message);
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

    // Store encrypted private detail in separate collection for FOUND reports only
    if (encryptedSecret) {
      await ItemSecret.create({
        itemId: createdItem._id,
        ...encryptedSecret,
      });
    }

    await createdItem.populate('createdBy', 'name');

    return res.status(201).json({
      success: true,
      message:
        aiAnalysisStatus === 'COMPLETED'
          ? `${kind === 'LOST' ? 'Lost' : 'Found'} item report created with AI image analysis.`
          : `${kind === 'LOST' ? 'Lost' : 'Found'} item report created. AI image analysis can be retried from the item page.`,
      data: {
        item: createdItem.toPublicJSON(),
      },
    });
  } catch (error) {
    // Roll back persisted DB item and uploaded Cloudinary image on partial failure
    if (createdItem?._id) {
      try {
        await ItemSecret.deleteOne({ itemId: createdItem._id });
        await Item.deleteOne({ _id: createdItem._id });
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
        new ApiError(403, 'Only the item owner can request AI analysis.'),
      );
    }

    if (activeAnalyses.has(itemId)) {
      return next(
        new ApiError(
          409,
          'AI analysis is already in progress for this item. Please wait a moment.',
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

      return res.status(200).json({
        success: true,
        message: 'AI image analysis completed successfully.',
        data: {
          item: item.toPublicJSON(),
        },
      });
    } catch (aiError) {
      console.error(`Gemini Vision re-analysis failed for item ${itemId}:`, aiError.message);
      item.aiAnalysisStatus = 'FAILED';
      await item.save();

      return res.status(502).json({
        success: false,
        message:
          'AI image analysis failed. Your item report is saved safely — please try again later.',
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

    const { kind, category, status, location, page, limit } = parsed.data;
    const filter = {};

    if (kind) filter.kind = kind;
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (location) {
      filter.location = { $regex: escapeRegex(location), $options: 'i' };
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Item.find(filter)
        .populate('createdBy', 'name')
        .sort({ reportedAt: -1, createdAt: -1 })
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
        if (item.status === 'OPEN') acc.open += 1;
        return acc;
      },
      { total: 0, lost: 0, found: 0, returned: 0, open: 0 },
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
    await item.populate('createdBy', 'name');

    return res.status(200).json({
      success: true,
      message: `Item marked as ${item.status}.`,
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

    // Delete encrypted private detail (if any) and item document
    await ItemSecret.deleteOne({ itemId: item._id });
    await Item.deleteOne({ _id: item._id });

    // Clean up Cloudinary asset safely
    const cloudCleanup = await deleteImageFromCloudinary(publicId);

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
