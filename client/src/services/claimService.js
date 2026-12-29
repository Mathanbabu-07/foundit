import api from './api.js';

export const createClaim = async (matchId) => {
  const response = await api.post('/claims', { matchId }, { timeout: 60000 });
  return response.data;
};

export const createDirectClaim = async (formData, onUploadProgress) => {
  const response = await api.post('/claims', formData, {
    timeout: 75000,
    onUploadProgress,
  });
  return response.data;
};

export const fetchMyClaims = async (paramsOrSignal, maybeSignal) => {
  // Supports both fetchMyClaims(signal) and fetchMyClaims({ role, status }, signal)
  const isSignal =
    paramsOrSignal &&
    typeof paramsOrSignal === 'object' &&
    'aborted' in paramsOrSignal;
  const params = isSignal ? {} : paramsOrSignal || {};
  const signal = isSignal ? paramsOrSignal : maybeSignal;
  const response = await api.get('/claims/me', { params, signal });
  return response.data;
};

export const fetchClaimById = async (id, signal) => {
  const response = await api.get(`/claims/${id}`, { signal });
  return response.data;
};

export const reviewClaim = async (id, action, reason = '') => {
  const response = await api.post(
    `/claims/${id}/review`,
    { action, reason },
    { timeout: 45000 },
  );
  return response.data;
};

export const submitClaimAnswer = async (id, answer) => {
  const response = await api.post(
    `/claims/${id}/answer`,
    { answer },
    { timeout: 45000 },
  );
  return response.data;
};

export const verifyClaimAnswer = submitClaimAnswer;

export const finalClaimDecision = async (id, action, reason = '') => {
  const response = await api.post(`/claims/${id}/final-decision`, {
    action,
    reason,
  });
  return response.data;
};

export const markClaimReturned = async (id) => {
  const response = await api.post(`/claims/${id}/mark-returned`, {});
  return response.data;
};

export const fetchClaimContact = async (id) => {
  const response = await api.get(`/claims/${id}/contact`);
  return response.data;
};
