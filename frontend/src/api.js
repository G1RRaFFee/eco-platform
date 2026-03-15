const API_BASE = import.meta.env.VITE_API_BASE || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Request failed');
  }

  return data;
}

export const api = {
  getStats: () => request('/stats/overview'),
  getUsers: () => request('/users'),
  getUserContribution: (userId) => request(`/users/${userId}/contribution`),
  getUserAchievements: (userId) => request(`/users/${userId}/achievements`),
  getLeaderboard: () => request('/users/leaderboard/top?limit=5'),
  getWasteTypes: () => request('/waste-types'),
  createWasteType: (payload) =>
    request('/waste-types', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteWasteType: (id) =>
    request(`/waste-types/${id}`, {
      method: 'DELETE',
    }),
  getCollectionPoints: (filters = {}) => {
    const params = new URLSearchParams();

    if (filters.city) params.set('city', filters.city);
    if (filters.wasteTypeId) params.set('wasteTypeId', filters.wasteTypeId);
    if (filters.q) params.set('q', filters.q);

    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/collection-points${query}`);
  },
  createCollectionPoint: (payload) =>
    request('/collection-points', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createReport: (payload) =>
    request('/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getReports: (userId) => {
    const query = userId ? `?userId=${userId}` : '';
    return request(`/reports${query}`);
  },
  getAllAchievements: () => request('/achievements'),
};