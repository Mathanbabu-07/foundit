import mongoose from 'mongoose';

const aiAttributesSchema = new mongoose.Schema(
  {
    itemType: { type: String, trim: true, default: null },
    category: { type: String, trim: true, default: null },
    color: { type: [String], default: [] },
    brand: { type: String, trim: true, default: null },
    specialMarks: { type: [String], default: [] },
    description: { type: String, trim: true, default: null },
  },
  { _id: false },
);

const itemSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator reference is required'],
      index: true,
    },
    kind: {
      type: String,
      enum: ['LOST', 'FOUND'],
      required: [true, 'Item kind (LOST or FOUND) is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Item title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [60, 'Category cannot exceed 60 characters'],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
    },
    cloudinaryPublicId: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    reportedAt: {
      type: Date,
      required: [true, 'Reported date is required'],
      index: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'CLAIM_PENDING', 'RETURNED'],
      default: 'OPEN',
      index: true,
    },
    aiAttributes: {
      type: aiAttributesSchema,
      default: null,
    },
    aiAnalysisStatus: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    aiAnalyzedAt: {
      type: Date,
      default: null,
    },
    aiModel: {
      type: String,
      trim: true,
      default: null,
    },
    embedding: {
      type: [Number],
      default: undefined,
      select: false,
    },
    embeddingModel: {
      type: String,
      trim: true,
      default: null,
    },
    embeddingDimensions: {
      type: Number,
      default: null,
    },
    embeddingStatus: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    embeddedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

itemSchema.index({ kind: 1, status: 1, reportedAt: -1 });
itemSchema.index({ createdBy: 1, createdAt: -1 });
itemSchema.index({ kind: 1, status: 1, embeddingStatus: 1 });
itemSchema.index({ title: 'text', description: 'text', location: 'text' });

itemSchema.methods.toPublicJSON = function toPublicJSON() {
  const populatedCreator =
    this.createdBy &&
    typeof this.createdBy === 'object' &&
    this.createdBy.name
      ? {
          id: this.createdBy._id.toString(),
          name: this.createdBy.name,
        }
      : {
          id: this.createdBy?.toString?.() || String(this.createdBy),
        };

  const publicAiAttributes = this.aiAttributes
    ? {
        itemType: this.aiAttributes.itemType ?? null,
        category: this.aiAttributes.category ?? null,
        color: Array.isArray(this.aiAttributes.color)
          ? this.aiAttributes.color
          : [],
        brand: this.aiAttributes.brand ?? null,
        specialMarks: Array.isArray(this.aiAttributes.specialMarks)
          ? this.aiAttributes.specialMarks
          : [],
        description: this.aiAttributes.description ?? null,
      }
    : null;

  return {
    id: this._id.toString(),
    createdBy: populatedCreator,
    kind: this.kind,
    title: this.title,
    category: this.category,
    description: this.description,
    imageUrl: this.imageUrl,
    location: this.location,
    reportedAt: this.reportedAt,
    status: this.status,
    aiAttributes: publicAiAttributes,
    aiAnalysisStatus: this.aiAnalysisStatus || 'PENDING',
    aiAnalyzedAt: this.aiAnalyzedAt || null,
    aiModel: this.aiModel || null,
    embeddingStatus: this.embeddingStatus || 'PENDING',
    embeddingModel: this.embeddingModel || null,
    embeddingDimensions: this.embeddingDimensions || null,
    embeddedAt: this.embeddedAt || null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Item = mongoose.model('Item', itemSchema);

export default Item;
