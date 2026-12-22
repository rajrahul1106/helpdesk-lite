import axios from 'axios';

// Where the JWT is kept in the browser
const TOKEN_KEY = 'helpdesk_token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// One configured client for every API call in the app
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Before each request: attach the token if we have one
api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// After each failed request: if a token we sent was rejected (expired or invalid),
// tell the app so it can log the user out. AuthContext registers this handler in 5B.
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const sentToken = Boolean(error.config?.headers?.Authorization);
    if (error.response?.status === 401 && sentToken && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

// Turn any failed request into one simple shape for the UI:
// { status, message, fieldErrors: { email: '...', password: '...' } }
export function getErrorInfo(error) {
  const data = error.response?.data;

  if (!error.response) {
    return { status: 0, message: 'Cannot reach the server. Is it running?', fieldErrors: {} };
  }

  const fieldErrors = {};
  for (const e of data?.errors || []) {
    fieldErrors[e.field] = e.message;
  }

  return {
    status: error.response.status,
    message: data?.message || 'Something went wrong',
    fieldErrors,
  };
}

export default api;