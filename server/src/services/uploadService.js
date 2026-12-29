import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';
import { ApiError } from '../utils/ApiError.js';

const UPLOAD_FOLDER = 'foundit/items';

const hasValidImageSignature = (buffer, mimeType) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return false;
  }

  // JPEG: FF D8 FF
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  // WebP: RIFF....WEBP
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
};

export const uploadImageBuffer = (file, options = {}) =>
  new Promise((resolve, reject) => {
    const folder = options.folder || UPLOAD_FOLDER;

    if (!file?.buffer) {
      return reject(new ApiError(400, 'An item photograph is required.'));
    }

    if (!isCloudinaryConfigured()) {
      return reject(
        new ApiError(
          500,
          'Image upload service is not configured on the server.',
        ),
      );
    }

    if (!hasValidImageSignature(file.buffer, file.mimetype)) {
      return reject(
        new ApiError(
          400,
          'Invalid image file contents. Please upload a valid JPEG, PNG, or WebP image.',
        ),
      );
    }

    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      },
      (error, result) => {
        if (error || !result?.secure_url || !result?.public_id) {
          return reject(
            new ApiError(
              502,
              'Failed to upload image to cloud storage. Please try again.',
            ),
          );
        }

        return resolve({
          imageUrl: result.secure_url,
          cloudinaryPublicId: result.public_id,
        });
      },
    );

    stream.end(file.buffer);
  });

export const deleteImageFromCloudinary = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured()) {
    return { deleted: false, skipped: true };
  }

  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
    });
    return { deleted: result?.result === 'ok', result: result?.result };
  } catch (error) {
    console.error(
      `Cloudinary cleanup failed for asset ${publicId}:`,
      error.message,
    );
    return { deleted: false, error: error.message };
  }
};
