/**
 * Lightweight in-memory sliding-window rate limiter for sensitive claim endpoints.
 * Zero external dependencies. Note: state resets on process restart and is per-instance.
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 20,
  message = 'Too many requests. Please wait before trying again.',
} = {}) => {
  const buckets = new Map();

  const cleanupExpired = (now) => {
    for (const [key, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, fresh);
      }
    }
  };

  return (req, res, next) => {
    const now = Date.now();
    if (buckets.size > 500) {
      cleanupExpired(now);
    }

    const key = req.userId ? `user:${req.userId}` : `ip:${req.ip || 'unknown'}`;
    const existing = buckets.get(key) || [];
    const recent = existing.filter((ts) => now - ts < windowMs);

    if (recent.length >= max) {
      const oldest = recent[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((windowMs - (now - oldest)) / 1000),
      );
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds,
      });
    }

    recent.push(now);
    buckets.set(key, recent);
    return next();
  };
};
