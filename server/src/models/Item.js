import mongoose from 'mongoose';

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
      enum: ['OPEN', 'RETURNED'],
      default: 'OPEN',
      index: true,
    },
    aiAttributes: {
      type: Object,
      default: null,
    },
    embedding: {
      type: [Number],
      default: undefined,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

itemSchema.index({ kind: 1, status: 1, reportedAt: -1 });
itemSchema.index({ createdBy: 1, createdAt: -1 });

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
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Item = mongoose.model('Item', itemSchema);

export default Item;
