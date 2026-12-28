import mongoose from 'mongoose';

const itemSecretSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      unique: true,
      index: true,
    },
    ciphertext: {
      type: String,
      required: true,
    },
    iv: {
      type: String,
      required: true,
    },
    authTag: {
      type: String,
      required: true,
    },
    algorithm: {
      type: String,
      default: 'aes-256-gcm',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

const ItemSecret = mongoose.model('ItemSecret', itemSecretSchema);

export default ItemSecret;
