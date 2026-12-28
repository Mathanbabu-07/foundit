import axios from 'axios';
import { getStoredToken } from '../utils/tokenStorage.js';

const baseURL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5000/api';

let onUnauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorizedHandler = typeof handler === 'function' ? handler : null;
};

const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    config.headers = config.headers ?? {};

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Allow browser/Axios to set multipart/form-data boundary automatically
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status ?? null;
    const requestUrl = error.config?.url || '';
    const hadAuthHeader = Boolean(error.config?.headers?.Authorization);

    if (
      status === 401 &&
      hadAuthHeader &&
      !requestUrl.includes('/auth/login') &&
      !requestUrl.includes('/auth/register') &&
      onUnauthorizedHandler
    ) {
      onUnauthorizedHandler();
    }

    const message =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED'
        ? 'Request timed out while contacting the API.'
        : 'Unable to reach the FoundIt backend server.');

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.details = error.response?.data?.details;
    normalizedError.cause = error;
    return Promise.reject(normalizedError);
  },
);

export default api;
