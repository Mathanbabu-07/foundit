import mongoose from 'mongoose';

const matchSignalsSchema = new mongoose.Schema(
  {
    categoryOverlap: { type: Boolean, default: false },
    locationOverlap: { type: Boolean, default: false },
    rankingScore: { type: Number, default: 0 },
  },
  { _id: false },
);

const matchSchema = new mongoose.Schema(
  {
    lostItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    foundItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    lostUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    foundUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    similarityScore: {
      type: Number,
      required: true,
      min: [-1, 'Similarity score must be >= -1'],
      max: [1, 'Similarity score must be <= 1'],
    },
    status: {
      type: String,
      enum: ['CANDIDATE', 'ACCEPTED', 'REJECTED', 'CLOSED'],
      default: 'CANDIDATE',
      index: true,
    },
    matchSignals: {
      type: matchSignalsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Prevent duplicate match records for the same LOST + FOUND pair
matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });
matchSchema.index({ lostUserId: 1, status: 1, similarityScore: -1 });
matchSchema.index({ foundUserId: 1, status: 1, similarityScore: -1 });

const Match = mongoose.model('Match', matchSchema);

export default Match;
