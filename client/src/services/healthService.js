import api from './api.js';

export const fetchApiHealth = async (signal) => {
  const response = await api.get('/health', { signal });
  return response.data;
};
