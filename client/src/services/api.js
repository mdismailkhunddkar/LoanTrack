import axios from 'axios';

const TOKEN_KEY = 'loantrack_token';
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

// Attach JWT Bearer token to outgoing requests when signed in.
api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Trigger session cleanup on 401 responses for protected endpoints.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthAttempt && typeof onUnauthorizedCallback === 'function') {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error, fallback = 'An unexpected error occurred.') {
  return error?.response?.data?.message || error?.message || fallback;
}

export async function fetchHealthStatus() {
  try {
    const response = await api.get('/health', {
      validateStatus: (status) => status === 200 || status === 503,
    });
    return {
      reachable: true,
      httpStatus: response.status,
      data: response.data,
    };
  } catch (error) {
    return {
      reachable: false,
      httpStatus: null,
      error: error.message || 'Unable to reach LoanTrack API server.',
    };
  }
}

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  getProfile: () => api.get('/profile').then((r) => r.data),
  updateProfile: (payload) => api.put('/profile', payload).then((r) => r.data),
};

export const contactsApi = {
  list: (params) => api.get('/contacts', { params }).then((r) => r.data),
  get: (id) => api.get(`/contacts/${id}`).then((r) => r.data),
  create: (payload) => api.post('/contacts', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/contacts/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/contacts/${id}`).then((r) => r.data),
};

export const loansApi = {
  list: (params) => api.get('/loans', { params }).then((r) => r.data),
  get: (id) => api.get(`/loans/${id}`).then((r) => r.data),
  create: (payload) => api.post('/loans', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/loans/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/loans/${id}`).then((r) => r.data),
  listRepayments: (loanId) => api.get(`/loans/${loanId}/repayments`).then((r) => r.data),
  addRepayment: (loanId, payload) => api.post(`/loans/${loanId}/repayments`, payload).then((r) => r.data),
  deleteRepayment: (repaymentId) => api.delete(`/repayments/${repaymentId}`).then((r) => r.data),
  sendReminder: (loanId) => api.post(`/loans/${loanId}/reminder`).then((r) => r.data),
};

export const transactionsApi = {
  list: (params) => api.get('/transactions', { params }).then((r) => r.data),
};

export const dashboardApi = {
  getSummary: () => api.get('/dashboard/summary').then((r) => r.data),
};

export const reportsApi = {
  async downloadCsv(endpoint, params, filename) {
    const response = await api.get(endpoint, {
      params,
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export default api;
