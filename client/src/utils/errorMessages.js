const TECHNICAL_PATTERNS = [
  /mongo(db|ose)?/i,
  /cloudinary/i,
  /gemini/i,
  /bcrypt/i,
  /\bjwt\b/i,
  /cast to objectid/i,
  /validationerror/i,
  /syntaxerror/i,
  /unexpected token/i,
  /econnrefused/i,
  /etimedout/i,
  /enotfound/i,
  /stack trace/i,
  /entity\.parse/i,
  /multer/i,
  /\/api\//i,
  /port\s*5000/i,
  /503|502|500\b/,
  /resource_exhausted/i,
  /aes-256/i,
];

/**
 * Translate backend / network errors into calm, user-friendly copy.
 * Keeps legitimate validation errors intact while hiding technical internals.
 */
export const toUserFriendlyError = (error, fallbackMessage) => {
  const status = error?.status ?? error?.response?.status ?? null;
  const rawMessage =
    (typeof error?.response?.data?.message === 'string' &&
      error.response.data.message) ||
    (typeof error?.message === 'string' && error.message) ||
    '';

  if (status === 401) {
    if (/invalid email or password/i.test(rawMessage)) {
      return 'Incorrect email or password. Please try again.';
    }
    if (/expired/i.test(rawMessage)) {
      return 'Your session has expired. Please log in again.';
    }
    return 'Please sign in to continue.';
  }

  if (status === 403) {
    if (/claim your own/i.test(rawMessage)) {
      return 'You cannot submit a claim on your own found item report.';
    }
    if (/contact details are only unlocked/i.test(rawMessage)) {
      return 'Contact details become available only after verification passes.';
    }
    return 'You do not have permission to perform this action.';
  }

  if (status === 404) {
    if (/item/i.test(rawMessage)) return 'This item report could not be found.';
    if (/match/i.test(rawMessage)) return 'This match could not be found.';
    if (/claim/i.test(rawMessage)) return 'This claim could not be found.';
    return 'The requested resource could not be found.';
  }

  if (status === 409) {
    if (/email already exists/i.test(rawMessage)) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (/active claim already exists/i.test(rawMessage)) {
      return 'You already have an active claim for this match.';
    }
    if (/already in progress/i.test(rawMessage)) {
      return 'This action is already running. Please wait a moment.';
    }
    if (/manual review/i.test(rawMessage)) {
      return 'This claim is awaiting review. Further attempts are paused.';
    }
    return rawMessage && !TECHNICAL_PATTERNS.some((p) => p.test(rawMessage))
      ? rawMessage
      : 'This request conflicts with an existing record.';
  }

  if (status === 423) {
    return 'This claim is locked after reaching the maximum number of attempts.';
  }

  if (status === 429) {
    if (error?.response?.data?.retryAfterSeconds) {
      const secs = error.response.data.retryAfterSeconds;
      return `Please wait ${secs} second${secs === 1 ? '' : 's'} before trying again.`;
    }
    return 'Too many attempts right now. Please wait a moment and try again.';
  }

  if (status === 502 || status === 503 || status === 504) {
    if (/upload|image|cloud/i.test(rawMessage)) {
      return "We couldn't upload your image. Please try another image.";
    }
    if (/analysis|ai/i.test(rawMessage)) {
      return 'Image analysis is temporarily unavailable. Your report is still saved.';
    }
    return 'Some services are temporarily unavailable. Please try again later.';
  }

  if (error?.code === 'ECONNABORTED' || error?.code === 'ERR_NETWORK') {
    return 'We could not reach FoundIt right now. Check your connection and try again.';
  }

  if (status === 400 && rawMessage) {
    if (/size exceeds|5 mb/i.test(rawMessage)) {
      return 'Please choose an image that is 5 MB or smaller.';
    }
    if (/unsupported image|invalid image/i.test(rawMessage)) {
      return 'Please upload a valid JPEG, PNG, or WebP image.';
    }
    if (/invalid json/i.test(rawMessage)) {
      return 'Something went wrong sending your request. Please try again.';
    }
    if (!TECHNICAL_PATTERNS.some((p) => p.test(rawMessage))) {
      return rawMessage;
    }
  }

  if (status && status >= 500) {
    return 'Some services are temporarily unavailable. Please try again later.';
  }

  if (rawMessage && !TECHNICAL_PATTERNS.some((p) => p.test(rawMessage))) {
    return rawMessage;
  }

  return fallbackMessage || 'Something went wrong. Please try again.';
};
