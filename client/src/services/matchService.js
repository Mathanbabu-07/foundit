import api from './api.js';

export const fetchMatches = async (params = {}, signal) => {
  const response = await api.get('/matches', { params, signal });
  return response.data;
};

export const fetchMatchById = async (id, signal) => {
  const response = await api.get(`/matches/${id}`, { signal });
  return response.data;
};

export const updateMatchStatus = async (id, status) => {
  const response = await api.patch(`/matches/${id}/status`, { status });
  return response.data;
};

export const regenerateItemEmbedding = async (itemId) => {
  const response = await api.post(
    `/items/${itemId}/generate-embedding`,
    {},
    { timeout: 60000 },
  );
  return response.data;
};
