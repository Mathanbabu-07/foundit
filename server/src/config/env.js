import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (value) => {
  if (!value) {
    return ['http://localhost:5173'];
  }

  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigins: parseOrigins(process.env.CLIENT_URL),
  mongoUri: process.env.MONGO_URI?.trim() || '',
  mongoDbName: 'foundit',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || '',
    apiKey: process.env.CLOUDINARY_API_KEY?.trim() || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || '',
  },
  privateDataEncryptionKey:
    process.env.PRIVATE_DATA_ENCRYPTION_KEY?.trim() || '',
  uploadMaxBytes: 5 * 1024 * 1024, // 5 MB
  gemini: {
    apiKey: process.env.GEMINI_API_KEY?.trim() || '',
    visionModel: process.env.GEMINI_VISION_MODEL?.trim() || 'gemini-2.5-flash',
    timeoutMs: 60000,
  },
};
