import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

const storage = multer.memoryStorage();

const fileFilter = (_req, file, callback) => {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
    return callback(
      new ApiError(
        400,
        'Unsupported image type. Please upload a JPEG, PNG, or WebP image.',
      ),
    );
  }
  return callback(null, true);
};

export const uploadSingleImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.uploadMaxBytes,
    files: 1,
  },
}).single('image');

export const uploadOptionalClaimImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.uploadMaxBytes,
    files: 1,
  },
}).single('image');
