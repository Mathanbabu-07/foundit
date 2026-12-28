const TOKEN_KEY = 'foundit_auth_token';

/**
 * MVP token storage using localStorage.
 * Trade-off: JavaScript-accessible storage carries XSS exposure risk compared
 * to HttpOnly cookies. Never store passwords or sensitive secrets here.
 */
export const getStoredToken = () => {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // Ignore storage errors (e.g., restricted browser context)
  }
};

export const clearStoredToken = () => {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
};
