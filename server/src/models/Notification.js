import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'MATCH_FOUND',
  'CLAIM_RECEIVED',
  'CLAIM_PRELIM_ACCEPTED',
  'CLAIM_REJECTED',
  'CLAIM_QUESTION_AVAILABLE',
  'CLAIM_ANSWER_SUBMITTED',
  'CLAIM_FINAL_APPROVED',
  'CLAIM_FINAL_REJECTED',
  'CONTACT_UNLOCKED',
  'ITEM_RETURNED',
  'CLAIM_CLOSED_ITEM_RETURNED',
];

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    relatedItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      default: null,
    },
    relatedClaimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      default: null,
    },
    relatedMatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      default: null,
    },
    dedupeKey: {
      type: String,
      trim: true,
      default: undefined,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, isRead: 1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

notificationSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    type: this.type,
    title: this.title,
    message: this.message,
    relatedItemId: this.relatedItemId ? this.relatedItemId.toString() : null,
    relatedClaimId: this.relatedClaimId ? this.relatedClaimId.toString() : null,
    relatedMatchId: this.relatedMatchId ? this.relatedMatchId.toString() : null,
    isRead: Boolean(this.isRead),
    readAt: this.readAt || null,
    createdAt: this.createdAt,
  };
};

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
