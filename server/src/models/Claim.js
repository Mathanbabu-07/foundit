import mongoose from 'mongoose';
import {
  ACTIVE_CLAIM_STATUSES,
  CLAIM_STATUSES,
} from '../utils/claimStateMachine.js';
import { decryptText } from '../utils/encryption.js';

const encryptedFieldSchema = new mongoose.Schema(
  {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    algorithm: { type: String, default: 'aes-256-gcm' },
  },
  { _id: false },
);

const aiComparisonSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
    },
    similarityScore: { type: Number, default: null },
    comparisonStatus: {
      type: String,
      enum: ['REQUIRES_REVIEW', 'HIGH_SIMILARITY', 'LOW_SIMILARITY', 'UNAVAILABLE'],
      default: 'REQUIRES_REVIEW',
    },
    matchedAttributes: { type: [String], default: [] },
    differences: { type: [String], default: [] },
    summary: { type: String, trim: true, default: null },
    claimantAiAttributes: { type: Object, default: null },
    model: { type: String, trim: true, default: null },
  },
  { _id: false },
);

const aiAssessmentSchema = new mongoose.Schema(
  {
    outcome: {
      type: String,
      enum: ['PASSED', 'FAILED', 'MANUAL_REVIEW', null],
      default: null,
    },
    summary: { type: String, trim: true, default: null },
  },
  { _id: false },
);

const claimSchema = new mongoose.Schema(
  {
    claimType: {
      type: String,
      enum: ['DIRECT', 'MATCH_LINKED'],
      default: 'DIRECT',
      index: true,
    },
    lostItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      default: null,
      index: true,
    },
    foundItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      default: null,
      index: true,
    },
    claimantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    finderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // Direct-claim evidence snapshots (contact fields encrypted at rest)
    claimantNameSnapshot: { type: String, trim: true, default: '' },
    claimantEmailEncrypted: { type: encryptedFieldSchema, default: null },
    claimantPhoneEncrypted: { type: encryptedFieldSchema, default: null },
    claimedItemName: { type: String, trim: true, maxlength: 140, default: '' },
    claimedCategory: { type: String, trim: true, maxlength: 80, default: '' },
    claimantDescription: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    lostLocation: { type: String, trim: true, maxlength: 200, default: '' },
    lostDate: { type: Date, default: null },
    additionalIdentifyingInformation: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    claimantImageUrl: { type: String, trim: true, default: '' },
    claimantCloudinaryPublicId: { type: String, trim: true, default: '' },

    // AI comparison against public Found item info only
    aiComparison: {
      type: aiComparisonSchema,
      default: () => ({ status: 'PENDING', comparisonStatus: 'REQUIRES_REVIEW' }),
    },

    // Workflow & review state machine
    claimStatus: {
      type: String,
      enum: CLAIM_STATUSES,
      default: 'UNDER_REVIEW',
      index: true,
    },
    finderReviewStatus: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED'],
      default: 'PENDING',
    },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' },
    finalRejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },

    // Private question verification (expected answer / secret NEVER stored here)
    question: {
      type: String,
      trim: true,
      maxlength: [300, 'Question cannot exceed 300 characters'],
      default: '',
    },
    answerSubmissionStatus: {
      type: String,
      enum: ['NOT_SUBMITTED', 'SUBMITTED'],
      default: 'NOT_SUBMITTED',
    },
    submittedAnswerEncrypted: {
      type: encryptedFieldSchema,
      default: null,
    },
    aiAssessment: {
      type: aiAssessmentSchema,
      default: null,
    },

    // Legacy compatibility & attempt limits
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'PASSED', 'FAILED', 'LOCKED', 'MANUAL_REVIEW'],
      default: 'PENDING',
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
      min: 1,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    finalApprovedAt: {
      type: Date,
      default: null,
    },
    returnedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Prevent duplicate active claims by the same claimant on the same Found item
claimSchema.index(
  { foundItemId: 1, claimantId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      claimStatus: { $in: ACTIVE_CLAIM_STATUSES },
    },
  },
);
claimSchema.index({ claimantId: 1, createdAt: -1 });
claimSchema.index({ finderId: 1, createdAt: -1 });

claimSchema.methods.toSafeJSON = function toSafeJSON(
  currentUserId,
  cooldownMs = 30000,
) {
  const isClaimant = this.claimantId.toString() === String(currentUserId);
  const isFinder = this.finderId.toString() === String(currentUserId);

  const lostItem =
    this.lostItemId && typeof this.lostItemId.toPublicJSON === 'function'
      ? this.lostItemId.toPublicJSON()
      : null;
  const foundItem =
    this.foundItemId && typeof this.foundItemId.toPublicJSON === 'function'
      ? this.foundItemId.toPublicJSON()
      : null;

  let cooldownSecondsRemaining = 0;
  if (
    this.lastAttemptAt &&
    this.attempts < this.maxAttempts &&
    ['QUESTION_PENDING', 'ANSWER_SUBMITTED'].includes(this.claimStatus) &&
    this.verificationStatus === 'FAILED'
  ) {
    const elapsed = Date.now() - new Date(this.lastAttemptAt).getTime();
    if (elapsed < cooldownMs) {
      cooldownSecondsRemaining = Math.ceil((cooldownMs - elapsed) / 1000);
    }
  }

  // Only decrypt submitted answer for the finder (to review) or the claimant (who wrote it)
  // NEVER expose expected answer or private identifying detail.
  let submittedAnswer = null;
  if (
    (isFinder || isClaimant) &&
    this.submittedAnswerEncrypted?.ciphertext &&
    this.answerSubmissionStatus === 'SUBMITTED'
  ) {
    try {
      submittedAnswer = decryptText(this.submittedAnswerEncrypted);
    } catch {
      submittedAnswer = null;
    }
  }

  // Show question only once preliminarily accepted (or on legacy claims that already had one)
  const canSeeQuestion = Boolean(
    this.question &&
      (this.claimStatus !== 'UNDER_REVIEW' ||
        this.claimType === 'MATCH_LINKED'),
  );

  return {
    id: this._id.toString(),
    claimType: this.claimType || (this.lostItemId ? 'MATCH_LINKED' : 'DIRECT'),
    matchId: this.matchId ? this.matchId.toString() : null,
    role: isClaimant ? 'CLAIMANT' : 'FINDER',
    claimStatus: this.claimStatus || 'UNDER_REVIEW',
    finderReviewStatus: this.finderReviewStatus || 'PENDING',
    rejectionReason: this.rejectionReason || '',
    finalRejectionReason: this.finalRejectionReason || '',

    // Evidence submitted by claimant (shared with finder for review)
    claimantName: this.claimantNameSnapshot || '',
    claimedItemName: this.claimedItemName || lostItem?.title || '',
    claimedCategory: this.claimedCategory || lostItem?.category || '',
    claimantDescription:
      this.claimantDescription || lostItem?.description || '',
    lostLocation: this.lostLocation || lostItem?.location || '',
    lostDate: this.lostDate || lostItem?.reportedAt || null,
    additionalIdentifyingInformation:
      this.additionalIdentifyingInformation || '',
    claimantImageUrl: this.claimantImageUrl || lostItem?.imageUrl || '',

    // AI comparison supporting evidence (never reveals private secret)
    aiComparison: this.aiComparison
      ? {
          status: this.aiComparison.status,
          similarityScore: this.aiComparison.similarityScore,
          comparisonStatus: this.aiComparison.comparisonStatus,
          matchedAttributes: this.aiComparison.matchedAttributes || [],
          differences: this.aiComparison.differences || [],
          summary: this.aiComparison.summary || null,
        }
      : null,

    // Private question & answer review
    question: canSeeQuestion ? this.question : '',
    answerSubmissionStatus: this.answerSubmissionStatus || 'NOT_SUBMITTED',
    submittedAnswer: isFinder ? submittedAnswer : undefined,
    aiAssessment:
      isFinder && this.aiAssessment
        ? {
            outcome: this.aiAssessment.outcome,
            summary: this.aiAssessment.summary,
          }
        : null,

    verificationStatus: this.verificationStatus,
    attempts: this.attempts,
    maxAttempts: this.maxAttempts,
    attemptsRemaining: Math.max(0, this.maxAttempts - this.attempts),
    cooldownSecondsRemaining,
    verifiedAt: this.verifiedAt || null,
    lastAttemptAt: this.lastAttemptAt || null,
    finalApprovedAt: this.finalApprovedAt || null,
    returnedAt: this.returnedAt || null,
    contactUnlocked:
      this.claimStatus === 'FINAL_APPROVED' || this.claimStatus === 'RETURNED',
    lostItem,
    foundItem,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Claim = mongoose.model('Claim', claimSchema);

export default Claim;
