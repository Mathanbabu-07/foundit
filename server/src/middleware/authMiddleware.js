import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';

export const authMiddleware = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required. Please sign in.'));
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    return next(new ApiError(401, 'Authentication token is missing.'));
  }

  try {
    const decoded = verifyToken(token);

    if (!decoded?.sub || typeof decoded.sub !== 'string') {
      return next(new ApiError(401, 'Invalid authentication token.'));
    }

    req.userId = decoded.sub;
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(
        new ApiError(401, 'Your session has expired. Please sign in again.'),
      );
    }

    return next(new ApiError(401, 'Invalid authentication token.'));
  }
};
