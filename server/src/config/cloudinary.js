import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

export const isCloudinaryConfigured = () =>
  Boolean(
    env.cloudinary.cloudName &&
      env.cloudinary.apiKey &&
      env.cloudinary.apiSecret,
  );

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export const verifyCloudinaryConnection = async () => {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary credentials are not configured in server .env');
  }

  return cloudinary.api.ping();
};

export default cloudinary;
