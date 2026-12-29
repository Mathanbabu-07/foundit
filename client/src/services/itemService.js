import api from './api.js';

export const createItemReport = async (formData, onUploadProgress) => {
  const response = await api.post('/items', formData, {
    timeout: 75000,
    onUploadProgress,
  });
  return response.data;
};

export const updateItemReport = async (id, payload) => {
  const response = await api.patch(`/items/${id}`, payload, {
    timeout: 45000,
  });
  return response.data;
};

export const analyzeItemReport = async (id) => {
  const response = await api.post(
    `/items/${id}/analyze`,
    {},
    { timeout: 75000 },
  );
  return response.data;
};

export const fetchItems = async (params = {}, signal) => {
  const response = await api.get('/items', { params, signal });
  return response.data;
};

export const fetchRecommendations = async (limit = 6, signal) => {
  const response = await api.get('/items/recommendations', {
    params: { limit },
    signal,
  });
  return response.data;
};

export const fetchItemById = async (id, signal) => {
  const response = await api.get(`/items/${id}`, { signal });
  return response.data;
};

export const fetchMyItems = async (signal) => {
  const response = await api.get('/users/me/items', { signal });
  return response.data;
};

export const updateItemStatus = async (id, status) => {
  const response = await api.patch(`/items/${id}/status`, { status });
  return response.data;
};

export const deleteItemReport = async (id) => {
  const response = await api.delete(`/items/${id}`);
  return response.data;
};
