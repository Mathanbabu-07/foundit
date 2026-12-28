import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;

const getEncryptionKey = () => {
  const rawKey = env.privateDataEncryptionKey;
  if (!rawKey) {
    throw new Error(
      'PRIVATE_DATA_ENCRYPTION_KEY is not defined in server environment variables.',
    );
  }

  // Accept either a 64-character hex string or a base64 string decoding to 32 bytes
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }

  const base64Buffer = Buffer.from(rawKey, 'base64');
  if (base64Buffer.length === 32) {
    return base64Buffer;
  }

  throw new Error(
    'PRIVATE_DATA_ENCRYPTION_KEY must decode to exactly 32 bytes (64 hex chars or 32-byte base64).',
  );
};

export const encryptText = (plainText) => {
  if (typeof plainText !== 'string' || plainText.trim().length === 0) {
    throw new Error('Cannot encrypt an empty private detail.');
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plainText.trim(), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    algorithm: ALGORITHM,
  };
};

export const decryptText = ({ ciphertext, iv, authTag }) => {
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(iv, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'hex')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
};
