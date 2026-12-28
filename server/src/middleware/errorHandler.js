import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  let statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  // Invalid JSON request body (e.g. malformed payload)
  if (err?.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request body.';
  }

  // Multer upload errors
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Image size exceeds the 5 MB limit.';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Unexpected upload field. Please send the image under field "image".';
    } else {
      message = err.message || 'Invalid file upload.';
    }
  }

  // Mongoose duplicate key error
  if (err?.code === 11000) {
    statusCode = 409;
    message = 'A record with that unique value already exists.';
  }

  // Mongoose validation error
  if (err?.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    const issues = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    message = issues[0]?.message || 'Validation failed.';
    details = issues;
  }

  // Mongoose invalid ObjectId
  if (err?.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier format.';
  }

  // JWT verification errors
  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    statusCode = 401;
    message =
      err.name === 'TokenExpiredError'
        ? 'Your session has expired. Please sign in again.'
        : 'Invalid authentication token.';
  }

  const payload = {
    success: false,
    message,
  };

  if (details !== undefined) {
    payload.details = details;
  }

  if (env.nodeEnv === 'development' && statusCode >= 500 && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};
