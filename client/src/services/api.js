import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

// Shared Axios instance for all LoanTrack API calls.
const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Fetches backend and MySQL connectivity status from GET /api/health.
 * Returns normalized health data even when the server responds with 503 (degraded DB).
 */
export async function fetchHealthStatus() {
  try {
    const response = await api.get('/health', {
      // Allow 503 so callers can inspect structured database disconnection details.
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

export default api;

