import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import Claim from '../models/Claim.js';
import Item from '../models/Item.js';
import ItemContact from '../models/ItemContact.js';
import ItemSecret from '../models/ItemSecret.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import { compareClaimWithFoundItem } from '../services/claimComparisonService.js';
import { generateVerificationQuestion } from '../services/claimQuestionService.js';
import { verifyClaimAnswer } from '../services/claimVerificationService.js';
import { createNotification } from '../services/notificationService.js';
import {
  deleteImageFromCloudinary,
  uploadImageBuffer,
} from '../services/uploadService.js';
import { ApiError } from '../utils/ApiError.js';
import {
  ACTIVE_CLAIM_STATUSES,
  canTransitionClaimStatus,
} from '../utils/claimStateMachine.js';
import { decryptText, encryptText } from '../utils/encryption.js';

const phoneRegex = /^[+\d][\d\s\-()]{5,18}\d$/;

const directClaimSchema = z.object({
  foundItemId: z.string().trim().min(1, 'Found item ID is required.').optional(),
  matchId: z.string().trim().optional(),
  lostItemId: z.string().trim().optional(),
  claimedItemName: z
    .string({ required_error: 'Please enter the item name.' })
    .trim()
    .min(2, 'Item name must be at least 2 characters.')
    .max(140, 'Item name cannot exceed 140 characters.'),
  claimedCategory: z
    .string({ required_error: 'Please select a category.' })
    .trim()
    .min(1, 'Please select a category.')
    .max(80),
  claimantDescription: z
    .string({ required_error: 'Please describe the item you lost.' })
    .trim()
    .min(10, 'Please enter at least 10 characters describing your item.')
    .max(2000, 'Description cannot exceed 2000 characters.'),
  lostLocation: z
    .string({ required_error: 'Please enter where you lost the item.' })
    .trim()
    .min(2, 'Location must be at least 2 characters.')
    .max(200, 'Location cannot exceed 200 characters.'),
  lostDate: z
    .string({ required_error: 'Please provide the date lost.' })
    .trim()
    .min(1, 'Please provide the date lost.')
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: 'Please provide a valid date.',
    }),
  additionalIdentifyingInformation: z
    .string()
    .trim()
    .max(1000, 'Additional details cannot exceed 1000 characters.')
    .optional()
    .or(z.literal('')),
  claimantEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address.')
    .max(160)
    .optional()
    .or(z.literal('')),
  claimantPhone: z
    .string()
    .trim()
    .max(24)
    .refine((val) => !val || phoneRegex.test(val), {
      message: 'Please provide a valid phone number.',
    })
    .optional()
    .or(z.literal('')),
  privacyAccepted: z
    .union([z.boolean(), z.string()])
    .transform((val) => val === true || val === 'true' || val === 'on')
    .refine((val) => val === true, {
      message: 'Please accept the privacy notice before submitting your claim.',
    }),
});

const legacyMatchClaimSchema = z.object({
  matchId: z
    .string({ required_error: 'Match ID is required.' })
    .trim()
    .min(1, 'Match ID is required.'),
});

const reviewClaimSchema = z.object({
  action: z.enum(['ACCEPT', 'REJECT'], {
    errorMap: () => ({ message: 'Action must be ACCEPT or REJECT.' }),
  }),
  reason: z
    .string()
    .trim()
    .max(500, 'Reason cannot exceed 500 characters.')
    .optional()
    .or(z.literal('')),
});

const answerClaimSchema = z.object({
  answer: z
    .string({ required_error: 'Verification answer is required.' })
    .trim()
    .min(2, 'Please enter a more detailed answer (at least 2 characters).')
    .max(500, 'Answer cannot exceed 500 characters.'),
});

const finalDecisionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT'], {
    errorMap: () => ({ message: 'Action must be APPROVE or REJECT.' }),
  }),
  reason: z
    .string()
    .trim()
    .max(500, 'Reason cannot exceed 500 characters.')
    .optional()
    .or(z.literal('')),
});

const ensureValidObjectId = (id, label = 'identifier') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
};

const safeDecrypt = (encryptedField) => {
  if (!encryptedField?.ciphertext) return null;
  try {
    return decryptText(encryptedField);
  } catch {
    return null;
  }
};

const ASSESSMENT_SUMMARY_BY_OUTCOME = {
  PASSED:
    'The submitted answer appears closely aligned with your private detail. Please verify and decide below.',
  FAILED:
    'The submitted answer did not appear to match your private detail. Please review before making your final decision.',
  MANUAL_REVIEW:
    'The automated check was inconclusive. Please carefully compare the submitted answer against your private detail.',
};

const populateClaim = (query) =>
  query.populate([
    { path: 'lostItemId', populate: { path: 'createdBy', select: 'name' } },
    { path: 'foundItemId', populate: { path: 'createdBy', select: 'name' } },
  ]);

/**
 * Create a claim either directly from a Found item (no prior Lost report required)
 * or linked to an existing Match/Lost report.
 */
export const createClaim = async (req, res, next) => {
  let uploadedAsset = null;

  try {
    const claimant = await User.findById(req.userId).select('name email');
    if (!claimant) {
      return next(new ApiError(401, 'Authenticated account not found.'));
    }

    const isDirectPayload =
      Boolean(req.body?.foundItemId) || Boolean(req.body?.claimedItemName);

    let claimType = 'DIRECT';
    let foundItem = null;
    let lostItem = null;
    let match = null;
    let evidence = null;
    let claimantEmail = claimant.email;
    let claimantPhone = '';

    if (isDirectPayload) {
      const parsed = directClaimSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(
          new ApiError(
            400,
            parsed.error.issues[0]?.message || 'Invalid claim details.',
          ),
        );
      }

      const data = parsed.data;
      if (!data.foundItemId) {
        return next(new ApiError(400, 'Found item ID is required.'));
      }
      ensureValidObjectId(data.foundItemId, 'found item ID');

      foundItem = await Item.findById(data.foundItemId)
        .select('+embedding')
        .populate('createdBy', 'name');

      if (!foundItem || foundItem.kind !== 'FOUND') {
        return next(new ApiError(404, 'Found item report not found.'));
      }

      if (data.matchId && mongoose.Types.ObjectId.isValid(data.matchId)) {
        match = await Match.findById(data.matchId);
        if (match && match.foundItemId.toString() === foundItem._id.toString()) {
          claimType = 'MATCH_LINKED';
        } else {
          match = null;
        }
      }

      if (data.lostItemId && mongoose.Types.ObjectId.isValid(data.lostItemId)) {
        const candidateLost = await Item.findById(data.lostItemId);
        if (
          candidateLost &&
          candidateLost.kind === 'LOST' &&
          candidateLost.createdBy.toString() === req.userId
        ) {
          lostItem = candidateLost;
          claimType = 'MATCH_LINKED';
        }
      }

      claimantEmail = data.claimantEmail?.trim() || claimant.email;
      claimantPhone = data.claimantPhone?.trim() || '';

      evidence = {
        claimedItemName: data.claimedItemName,
        claimedCategory: data.claimedCategory,
        claimantDescription: data.claimantDescription,
        lostLocation: data.lostLocation,
        lostDate: new Date(data.lostDate),
        additionalIdentifyingInformation:
          data.additionalIdentifyingInformation || '',
      };
    } else {
      // Legacy JSON `{ matchId }` flow — still enters UNDER_REVIEW so the finder stays in control
      const parsed = legacyMatchClaimSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(
          new ApiError(
            400,
            parsed.error.issues[0]?.message || 'Invalid claim request.',
          ),
        );
      }

      ensureValidObjectId(parsed.data.matchId, 'match ID');
      match = await Match.findById(parsed.data.matchId);
      if (!match) {
        return next(new ApiError(404, 'Potential match not found.'));
      }

      if (match.foundUserId.toString() === req.userId) {
        return next(
          new ApiError(403, 'You cannot claim your own found item report.'),
        );
      }

      if (match.lostUserId.toString() !== req.userId) {
        return next(
          new ApiError(
            403,
            'Only the owner of the matched lost report can claim this item.',
          ),
        );
      }

      if (!['CANDIDATE', 'ACCEPTED'].includes(match.status)) {
        return next(
          new ApiError(
            400,
            'Claims can only be created from an active candidate or accepted match.',
          ),
        );
      }

      [lostItem, foundItem] = await Promise.all([
        Item.findById(match.lostItemId).select('+embedding'),
        Item.findById(match.foundItemId)
          .select('+embedding')
          .populate('createdBy', 'name'),
      ]);

      if (!foundItem || !lostItem) {
        return next(new ApiError(404, 'Associated item reports not found.'));
      }

      claimType = 'MATCH_LINKED';
      evidence = {
        claimedItemName: lostItem.title,
        claimedCategory: lostItem.category,
        claimantDescription: lostItem.description,
        lostLocation: lostItem.location,
        lostDate: lostItem.reportedAt,
        additionalIdentifyingInformation: '',
      };
    }

    const finderId =
      typeof foundItem.createdBy === 'object' && foundItem.createdBy?._id
        ? foundItem.createdBy._id.toString()
        : foundItem.createdBy.toString();

    if (finderId === req.userId) {
      return next(
        new ApiError(403, 'You cannot claim your own found item report.'),
      );
    }

    if (foundItem.status !== 'OPEN') {
      return next(
        new ApiError(
          400,
          'This found item is no longer accepting new claims.',
        ),
      );
    }

    // Prevent duplicate active claims by the same claimant on the same Found item
    const existingClaim = await Claim.findOne({
      foundItemId: foundItem._id,
      claimantId: req.userId,
      claimStatus: { $in: ACTIVE_CLAIM_STATUSES },
    });

    if (existingClaim) {
      return next(
        new ApiError(
          409,
          'You already have an active claim for this found item.',
          { claimId: existingClaim._id.toString() },
        ),
      );
    }

    const secretDoc = await ItemSecret.findOne({ itemId: foundItem._id });
    if (!secretDoc) {
      return next(
        new ApiError(
          400,
          'This found item does not have private verification configured yet.',
        ),
      );
    }

    // Upload optional claimant photo to dedicated Cloudinary claims folder
    if (req.file) {
      uploadedAsset = await uploadImageBuffer(req.file, {
        folder: 'foundit/claims',
      });
    }

    // Run non-blocking AI comparison against PUBLIC found item attributes only
    // (never reads ItemSecret and never auto-approves ownership)
    let aiComparison = {
      status: 'FAILED',
      similarityScore: null,
      comparisonStatus: 'UNAVAILABLE',
      matchedAttributes: [],
      differences: [],
      summary:
        'Automatic comparison is temporarily unavailable. Please review the submitted details manually.',
      claimantAiAttributes: null,
      model: null,
    };

    try {
      aiComparison = await compareClaimWithFoundItem({
        foundItem,
        claimantEvidence: evidence,
        claimantFile: req.file || null,
      });
    } catch (compareError) {
      console.warn(
        '[Claim] Non-blocking AI comparison failed:',
        compareError.message,
      );
    }

    const claim = await Claim.create({
      claimType,
      lostItemId: lostItem?._id || null,
      foundItemId: foundItem._id,
      matchId: match?._id || null,
      claimantId: req.userId,
      finderId,
      claimantNameSnapshot: claimant.name,
      claimantEmailEncrypted: claimantEmail ? encryptText(claimantEmail) : null,
      claimantPhoneEncrypted: claimantPhone ? encryptText(claimantPhone) : null,
      claimedItemName: evidence.claimedItemName,
      claimedCategory: evidence.claimedCategory,
      claimantDescription: evidence.claimantDescription,
      lostLocation: evidence.lostLocation,
      lostDate: evidence.lostDate,
      additionalIdentifyingInformation:
        evidence.additionalIdentifyingInformation,
      claimantImageUrl: uploadedAsset?.imageUrl || '',
      claimantCloudinaryPublicId: uploadedAsset?.cloudinaryPublicId || '',
      aiComparison,
      claimStatus: 'UNDER_REVIEW',
      finderReviewStatus: 'PENDING',
      verificationStatus: 'PENDING',
      attempts: 0,
      maxAttempts: env.claims.maxAttempts,
    });

    await createNotification({
      recipientId: finderId,
      senderId: req.userId,
      type: 'CLAIM_RECEIVED',
      title: 'New claim received',
      message: `${claimant.name} submitted a claim for your found item "${foundItem.title}".`,
      relatedItemId: foundItem._id,
      relatedClaimId: claim._id,
      dedupeKey: `claim_received:${claim._id.toString()}`,
    });

    await populateClaim(claim);

    return res.status(201).json({
      success: true,
      message:
        'Claim submitted successfully. The finder has been notified to review your request.',
      data: {
        claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
      },
    });
  } catch (error) {
    if (uploadedAsset?.cloudinaryPublicId) {
      await deleteImageFromCloudinary(uploadedAsset.cloudinaryPublicId);
    }
    if (error?.code === 11000) {
      return next(
        new ApiError(
          409,
          'You already have an active claim for this found item.',
        ),
      );
    }
    return next(error);
  }
};

/**
 * Finder preliminary review: ACCEPT (generates private question from ItemSecret)
 * or REJECT (closes claim with optional reason).
 */
export const reviewClaim = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id, 'claim ID');

    const parsed = reviewClaimSchema.safeParse({
      action:
        typeof req.body?.action === 'string'
          ? req.body.action.trim().toUpperCase()
          : req.body?.action,
      reason: req.body?.reason,
    });

    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid review action.',
        ),
      );
    }

    const claim = await populateClaim(Claim.findById(req.params.id));
    if (!claim) {
      return next(new ApiError(404, 'Claim not found.'));
    }

    if (claim.finderId.toString() !== req.userId) {
      return next(
        new ApiError(403, 'Only the finder can review this claim.'),
      );
    }

    if (claim.claimStatus !== 'UNDER_REVIEW') {
      return next(
        new ApiError(400, 'This claim has already completed initial review.'),
      );
    }

    const { action, reason } = parsed.data;
    const itemTitle = claim.foundItemId?.title || 'found item';

    if (action === 'ACCEPT') {
      if (!claim.foundItemId || claim.foundItemId.status !== 'OPEN') {
        return next(
          new ApiError(400, 'This found item is no longer open for claims.'),
        );
      }

      if (!canTransitionClaimStatus(claim.claimStatus, 'QUESTION_PENDING')) {
        return next(
          new ApiError(400, 'Invalid claim status transition.'),
        );
      }

      const secretDoc = await ItemSecret.findOne({
        itemId: claim.foundItemId._id,
      });
      if (!secretDoc) {
        return next(
          new ApiError(
            500,
            'Private verification detail is unavailable for this item.',
          ),
        );
      }

      // Decrypt strictly in backend memory — never log or return plaintext
      const privateDetail = decryptText(secretDoc);
      const question = await generateVerificationQuestion({ privateDetail });

      claim.finderReviewStatus = 'ACCEPTED';
      claim.question = question;
      claim.claimStatus = 'QUESTION_PENDING';
      await claim.save();

      await Promise.all([
        createNotification({
          recipientId: claim.claimantId,
          senderId: req.userId,
          type: 'CLAIM_PRELIM_ACCEPTED',
          title: 'Claim accepted for verification',
          message: `Your claim for "${itemTitle}" passed initial review.`,
          relatedItemId: claim.foundItemId._id,
          relatedClaimId: claim._id,
          dedupeKey: `claim_prelim_accepted:${claim._id.toString()}`,
        }),
        createNotification({
          recipientId: claim.claimantId,
          senderId: req.userId,
          type: 'CLAIM_QUESTION_AVAILABLE',
          title: 'Verification question ready',
          message: `Please answer the private verification question for "${itemTitle}" so the finder can confirm ownership.`,
          relatedItemId: claim.foundItemId._id,
          relatedClaimId: claim._id,
          dedupeKey: `claim_question_available:${claim._id.toString()}`,
        }),
      ]);

      return res.status(200).json({
        success: true,
        message:
          'Claim accepted for verification. The claimant has been sent a private verification question.',
        data: {
          claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
        },
      });
    }

    // action === 'REJECT'
    claim.finderReviewStatus = 'REJECTED';
    claim.claimStatus = 'REJECTED';
    claim.rejectionReason = reason || '';
    await claim.save();

    await createNotification({
      recipientId: claim.claimantId,
      senderId: req.userId,
      type: 'CLAIM_REJECTED',
      title: 'Claim not accepted',
      message: reason
        ? `Your claim for "${itemTitle}" was declined: ${reason}`
        : `Your claim for "${itemTitle}" was declined after initial review.`,
      relatedItemId: claim.foundItemId?._id || null,
      relatedClaimId: claim._id,
      dedupeKey: `claim_rejected:${claim._id.toString()}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Claim declined and the claimant has been notified.',
      data: {
        claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Claimant submits their answer to the private verification question.
 * Answer is encrypted in DB and evaluated as a supporting assessment ONLY;
 * contact details remain locked until the finder gives final approval.
 */
export const submitClaimAnswer = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id, 'claim ID');

    const parsed = answerClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid verification answer.',
        ),
      );
    }

    const claim = await populateClaim(Claim.findById(req.params.id));
    if (!claim) {
      return next(new ApiError(404, 'Claim not found.'));
    }

    if (claim.claimantId.toString() !== req.userId) {
      return next(
        new ApiError(403, 'Only the claimant can submit an answer for this claim.'),
      );
    }

    if (claim.claimStatus === 'UNDER_REVIEW') {
      return next(
        new ApiError(
          400,
          'Please wait for the finder to complete initial review before answering.',
        ),
      );
    }

    if (claim.claimStatus === 'ANSWER_SUBMITTED') {
      return next(
        new ApiError(
          400,
          'Your answer has already been submitted and is awaiting the finder’s final review.',
        ),
      );
    }

    if (['FINAL_APPROVED', 'RETURNED'].includes(claim.claimStatus)) {
      return next(
        new ApiError(400, 'This claim has already been approved.'),
      );
    }

    if (['REJECTED', 'CANCELLED'].includes(claim.claimStatus)) {
      return next(new ApiError(400, 'This claim is closed.'));
    }

    if (claim.claimStatus === 'MANUAL_REVIEW') {
      return next(
        new ApiError(
          409,
          'This claim is currently awaiting manual review by the finder.',
        ),
      );
    }

    if (claim.attempts >= claim.maxAttempts) {
      claim.verificationStatus = 'LOCKED';
      claim.claimStatus = 'MANUAL_REVIEW';
      await claim.save();
      return next(
        new ApiError(
          423,
          'Maximum answer attempts reached. The finder must review this claim manually.',
        ),
      );
    }

    if (claim.lastAttemptAt) {
      const elapsed = Date.now() - new Date(claim.lastAttemptAt).getTime();
      if (elapsed < env.claims.cooldownMs) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((env.claims.cooldownMs - elapsed) / 1000),
        );
        res.set('Retry-After', String(retryAfterSeconds));
        return res.status(429).json({
          success: false,
          message: `Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} before trying again.`,
          retryAfterSeconds,
          data: {
            claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
          },
        });
      }
    }

    if (!claim.foundItemId || claim.foundItemId.status !== 'OPEN') {
      return next(
        new ApiError(400, 'The associated found item is no longer open.'),
      );
    }

    const secretDoc = await ItemSecret.findOne({
      itemId: claim.foundItemId._id,
    });
    if (!secretDoc) {
      return next(
        new ApiError(
          500,
          'Verification detail is unavailable. Please contact support.',
        ),
      );
    }

    // Encrypt submitted answer so plaintext answer is never stored in MongoDB
    claim.submittedAnswerEncrypted = encryptText(parsed.data.answer);
    claim.answerSubmissionStatus = 'SUBMITTED';
    claim.attempts += 1;
    claim.lastAttemptAt = new Date();

    // Supporting assessment only — never auto-approves or releases contact details
    const privateDetail = decryptText(secretDoc);
    let assessmentOutcome = 'MANUAL_REVIEW';
    try {
      const evaluation = await verifyClaimAnswer({
        privateDetail,
        claimantAnswer: parsed.data.answer,
      });
      assessmentOutcome = evaluation.outcome || 'MANUAL_REVIEW';
    } catch (evalError) {
      console.warn(
        '[Claim] Assessment fallback to MANUAL_REVIEW:',
        evalError.message,
      );
      assessmentOutcome = 'MANUAL_REVIEW';
    }

    claim.aiAssessment = {
      outcome: assessmentOutcome,
      summary:
        ASSESSMENT_SUMMARY_BY_OUTCOME[assessmentOutcome] ||
        ASSESSMENT_SUMMARY_BY_OUTCOME.MANUAL_REVIEW,
    };
    claim.verificationStatus =
      assessmentOutcome === 'PASSED'
        ? 'PASSED'
        : assessmentOutcome === 'FAILED'
          ? 'FAILED'
          : 'MANUAL_REVIEW';

    if (assessmentOutcome === 'PASSED' || assessmentOutcome === 'FAILED') {
      claim.claimStatus = 'ANSWER_SUBMITTED';
    } else {
      claim.claimStatus = 'MANUAL_REVIEW';
    }

    await claim.save();

    const itemTitle = claim.foundItemId?.title || 'found item';
    await createNotification({
      recipientId: claim.finderId,
      senderId: req.userId,
      type: 'CLAIM_ANSWER_SUBMITTED',
      title: 'Verification answer submitted',
      message: `The claimant answered your verification question for "${itemTitle}". Please review and make your final decision.`,
      relatedItemId: claim.foundItemId._id,
      relatedClaimId: claim._id,
      dedupeKey: `claim_answer:${claim._id.toString()}:${claim.attempts}`,
    });

    return res.status(200).json({
      success: true,
      message:
        'Your verification answer has been submitted. Contact details will unlock only if the finder approves your claim.',
      data: {
        claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Finder makes the final ownership decision after reviewing the claimant's
 * verification answer. Atomic guard guarantees at most one FINAL_APPROVED claim
 * per found item.
 */
export const finalClaimDecision = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id, 'claim ID');

    const parsed = finalDecisionSchema.safeParse({
      action:
        typeof req.body?.action === 'string'
          ? req.body.action.trim().toUpperCase()
          : req.body?.action,
      reason: req.body?.reason,
    });

    if (!parsed.success) {
      return next(
        new ApiError(
          400,
          parsed.error.issues[0]?.message || 'Invalid final decision.',
        ),
      );
    }

    const claim = await populateClaim(Claim.findById(req.params.id));
    if (!claim) {
      return next(new ApiError(404, 'Claim not found.'));
    }

    if (claim.finderId.toString() !== req.userId) {
      return next(
        new ApiError(403, 'Only the finder can make the final decision.'),
      );
    }

    if (
      !['ANSWER_SUBMITTED', 'MANUAL_REVIEW', 'QUESTION_PENDING'].includes(
        claim.claimStatus,
      )
    ) {
      return next(
        new ApiError(
          400,
          'A final decision can only be made after verification has started.',
        ),
      );
    }

    const { action, reason } = parsed.data;
    const itemId = claim.foundItemId?._id;
    const itemTitle = claim.foundItemId?.title || 'found item';

    if (action === 'APPROVE') {
      if (!itemId) {
        return next(new ApiError(404, 'Associated found item not found.'));
      }

      // Atomic conditional lock prevents two competing claims from both reaching FINAL_APPROVED
      const lockedItem = await Item.findOneAndUpdate(
        { _id: itemId, status: 'OPEN' },
        { $set: { status: 'CLAIM_PENDING' } },
        { new: true },
      );

      if (!lockedItem) {
        return next(
          new ApiError(
            409,
            'Another claim has already been approved or this item is no longer open.',
          ),
        );
      }

      const conflicting = await Claim.exists({
        _id: { $ne: claim._id },
        foundItemId: itemId,
        claimStatus: { $in: ['FINAL_APPROVED', 'RETURNED'] },
      });

      if (conflicting) {
        await Item.updateOne(
          { _id: itemId, status: 'CLAIM_PENDING' },
          { $set: { status: 'OPEN' } },
        );
        return next(
          new ApiError(
            409,
            'Another claim for this item has already been approved.',
          ),
        );
      }

      const updatedClaim = await Claim.findOneAndUpdate(
        {
          _id: claim._id,
          finderId: req.userId,
          claimStatus: {
            $in: ['ANSWER_SUBMITTED', 'MANUAL_REVIEW', 'QUESTION_PENDING'],
          },
        },
        {
          $set: {
            claimStatus: 'FINAL_APPROVED',
            verificationStatus: 'PASSED',
            verifiedAt: claim.verifiedAt || new Date(),
            finalApprovedAt: new Date(),
          },
        },
        { new: true },
      );

      if (!updatedClaim) {
        await Item.updateOne(
          { _id: itemId, status: 'CLAIM_PENDING' },
          { $set: { status: 'OPEN' } },
        );
        return next(
          new ApiError(
            409,
            'This claim status changed before approval could complete.',
          ),
        );
      }

      await Promise.all([
        createNotification({
          recipientId: updatedClaim.claimantId,
          senderId: req.userId,
          type: 'CLAIM_FINAL_APPROVED',
          title: 'Claim approved',
          message: `The finder approved your claim for "${itemTitle}".`,
          relatedItemId: itemId,
          relatedClaimId: updatedClaim._id,
          dedupeKey: `claim_final_approved:${updatedClaim._id.toString()}`,
        }),
        createNotification({
          recipientId: updatedClaim.claimantId,
          senderId: req.userId,
          type: 'CONTACT_UNLOCKED',
          title: 'Contact details unlocked',
          message: `You can now view contact details to coordinate safe handover for "${itemTitle}".`,
          relatedItemId: itemId,
          relatedClaimId: updatedClaim._id,
          dedupeKey: `contact_unlocked:${updatedClaim._id.toString()}`,
        }),
      ]);

      await populateClaim(updatedClaim);

      return res.status(200).json({
        success: true,
        message:
          'Claim approved! Contact details are now unlocked for both parties to arrange a safe handover.',
        data: {
          claim: updatedClaim.toSafeJSON(req.userId, env.claims.cooldownMs),
        },
      });
    }

    // action === 'REJECT'
    claim.claimStatus = 'REJECTED';
    claim.finalRejectionReason = reason || '';
    await claim.save();

    await createNotification({
      recipientId: claim.claimantId,
      senderId: req.userId,
      type: 'CLAIM_FINAL_REJECTED',
      title: 'Claim not approved',
      message: reason
        ? `Your claim for "${itemTitle}" was not approved: ${reason}`
        : `Your claim for "${itemTitle}" was not approved after reviewing your verification answer.`,
      relatedItemId: itemId || null,
      relatedClaimId: claim._id,
      dedupeKey: `claim_final_rejected:${claim._id.toString()}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Claim rejected. Contact details remain hidden.',
      data: {
        claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Finder marks an approved handover as completed (RETURNED).
 * Atomically closes active matches and competing claims on the same found item.
 */
export const markClaimReturned = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id, 'claim ID');

    const claim = await Claim.findOneAndUpdate(
      {
        _id: req.params.id,
        finderId: req.userId,
        claimStatus: 'FINAL_APPROVED',
      },
      {
        $set: {
          claimStatus: 'RETURNED',
          returnedAt: new Date(),
        },
      },
      { new: true },
    );

    if (!claim) {
      const existing = await Claim.findById(req.params.id);
      if (!existing) {
        return next(new ApiError(404, 'Claim not found.'));
      }
      if (existing.finderId.toString() !== req.userId) {
        return next(
          new ApiError(403, 'Only the finder can mark this item as returned.'),
        );
      }
      return next(
        new ApiError(
          400,
          'Only a final-approved claim can be marked as returned.',
        ),
      );
    }

    const foundItem = await Item.findByIdAndUpdate(
      claim.foundItemId,
      { $set: { status: 'RETURNED' } },
      { new: true },
    );

    if (claim.lostItemId) {
      await Item.updateOne(
        { _id: claim.lostItemId, status: { $ne: 'RETURNED' } },
        { $set: { status: 'RETURNED' } },
      );
    }

    await Match.updateMany(
      {
        $or: [
          { foundItemId: claim.foundItemId },
          ...(claim.lostItemId ? [{ lostItemId: claim.lostItemId }] : []),
        ],
        status: { $in: ['CANDIDATE', 'ACCEPTED'] },
      },
      { $set: { status: 'CLOSED' } },
    );

    const itemTitle = foundItem?.title || 'found item';

    await createNotification({
      recipientId: claim.claimantId,
      senderId: req.userId,
      type: 'ITEM_RETURNED',
      title: 'Item marked as returned',
      message: `Handover for "${itemTitle}" has been marked complete. Glad it made it back!`,
      relatedItemId: claim.foundItemId,
      relatedClaimId: claim._id,
      dedupeKey: `item_returned:${claim._id.toString()}`,
    });

    // Close competing active claims on the same found item and notify claimants
    const competingClaims = await Claim.find({
      _id: { $ne: claim._id },
      foundItemId: claim.foundItemId,
      claimStatus: { $in: ACTIVE_CLAIM_STATUSES },
    });

    for (const other of competingClaims) {
      other.claimStatus = 'CANCELLED';
      await other.save();

      await createNotification({
        recipientId: other.claimantId,
        senderId: req.userId,
        type: 'CLAIM_CLOSED_ITEM_RETURNED',
        title: 'Item returned to owner',
        message: `The found item "${itemTitle}" has been returned to its verified owner, so your claim was closed.`,
        relatedItemId: claim.foundItemId,
        relatedClaimId: other._id,
        dedupeKey: `claim_closed:${other._id.toString()}`,
      });
    }

    await populateClaim(claim);

    return res.status(200).json({
      success: true,
      message: 'Item marked as returned and competing claims were closed.',
      data: {
        claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyClaims = async (req, res, next) => {
  try {
    const roleFilter =
      typeof req.query.role === 'string'
        ? req.query.role.trim().toLowerCase()
        : '';
    const statusFilter =
      typeof req.query.status === 'string' && req.query.status.trim()
        ? req.query.status.trim().toUpperCase()
        : '';

    let query = {};
    if (roleFilter === 'claimant') {
      query.claimantId = req.userId;
    } else if (roleFilter === 'finder') {
      query.finderId = req.userId;
    } else {
      query.$or = [{ claimantId: req.userId }, { finderId: req.userId }];
    }

    if (statusFilter) {
      query.claimStatus = statusFilter;
    }

    const claims = await populateClaim(
      Claim.find(query).sort({ updatedAt: -1, createdAt: -1 }),
    );

    return res.status(200).json({
      success: true,
      data: {
        claims: claims.map((claim) =>
          claim.toSafeJSON(req.userId, env.claims.cooldownMs),
        ),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getClaimById = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id, 'claim ID');

    const claim = await populateClaim(Claim.findById(req.params.id));
    if (!claim) {
      return next(new ApiError(404, 'Claim not found.'));
    }

    const isParticipant =
      claim.claimantId.toString() === req.userId ||
      claim.finderId.toString() === req.userId;

    if (!isParticipant) {
      return next(
        new ApiError(403, 'You are not authorized to view this claim.'),
      );
    }

    return res.status(200).json({
      success: true,
      data: {
        claim: claim.toSafeJSON(req.userId, env.claims.cooldownMs),
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Contact release endpoint — strictly gated on FINAL_APPROVED or RETURNED.
 * Decrypts ItemContact (finder) or encrypted claim contact snapshot (claimant).
 * Never exposes ItemSecret.
 */
export const getClaimContact = async (req, res, next) => {
  try {
    ensureValidObjectId(req.params.id, 'claim ID');

    const claim = await Claim.findById(req.params.id).populate('foundItemId');
    if (!claim) {
      return next(new ApiError(404, 'Claim not found.'));
    }

    const isClaimant = claim.claimantId.toString() === req.userId;
    const isFinder = claim.finderId.toString() === req.userId;

    if (!isClaimant && !isFinder) {
      return next(
        new ApiError(
          403,
          'You are not authorized to access contact details for this claim.',
        ),
      );
    }

    if (!['FINAL_APPROVED', 'RETURNED'].includes(claim.claimStatus)) {
      return next(
        new ApiError(
          403,
          'Contact details remain hidden until the finder grants final approval.',
        ),
      );
    }

    if (isClaimant) {
      const [finderUser, itemContact] = await Promise.all([
        User.findById(claim.finderId).select('name email'),
        ItemContact.findOne({ itemId: claim.foundItemId?._id }),
      ]);

      if (!finderUser) {
        return next(new ApiError(404, 'Contact account not found.'));
      }

      const email =
        safeDecrypt(itemContact?.emailEncrypted) || finderUser.email || '';
      const phone = safeDecrypt(itemContact?.phoneEncrypted) || '';

      return res.status(200).json({
        success: true,
        message:
          'Arrange a safe handover in a public place and confirm when received.',
        data: {
          contactRole: 'FINDER',
          contact: {
            name: finderUser.name,
            email,
            phone,
          },
        },
      });
    }

    // Finder viewing approved claimant contact
    const claimantUser = await User.findById(claim.claimantId).select(
      'name email',
    );
    if (!claimantUser) {
      return next(new ApiError(404, 'Contact account not found.'));
    }

    const email =
      safeDecrypt(claim.claimantEmailEncrypted) || claimantUser.email || '';
    const phone = safeDecrypt(claim.claimantPhoneEncrypted) || '';

    return res.status(200).json({
      success: true,
      message:
        'Arrange a safe handover in a public place and mark the item as returned once handed over.',
      data: {
        contactRole: 'CLAIMANT',
        contact: {
          name: claim.claimantNameSnapshot || claimantUser.name,
          email,
          phone,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Keep backwards-compatible export alias for `/verify` route
export const verifyClaim = submitClaimAnswer;
