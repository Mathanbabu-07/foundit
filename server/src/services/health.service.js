import { env } from '../config/env.js';

export const getHealthStatus = () => ({
  success: true,
  message: 'FoundIt API is running',
  environment: env.nodeEnv,
});
