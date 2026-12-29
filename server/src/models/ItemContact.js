import mongoose from 'mongoose';

const encryptedFieldSchema = new mongoose.Schema(
  {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    algorithm: { type: String, default: 'aes-256-gcm' },
  },
  { _id: false },
);

/**
 * Stores encrypted finder contact information separately from public Item docs.
 * Released only to authorized parties after final claim approval.
 */
const itemContactSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      unique: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    emailEncrypted: {
      type: encryptedFieldSchema,
      default: null,
    },
    phoneEncrypted: {
      type: encryptedFieldSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

const ItemContact = mongoose.model('ItemContact', itemContactSchema);

export default ItemContact;
