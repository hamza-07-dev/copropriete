import axios from 'axios';

const handle401 = () => {
  localStorage.clear();
  if (!window.location.pathname.startsWith('/login')) {
    window.location.href = '/login';
  }
};

const handleEmailVerificationRequired = (response) => {
  if (!response?.data?.requires_email_verification) return;
  if (!localStorage.getItem('auth_token')) return;
  if (window.location.pathname.startsWith('/verify-email')) return;

  const email = response.data.email || '';
  const query = email ? `?email=${encodeURIComponent(email)}` : '';
  window.location.href = `/verify-email${query}`;
};

// Default API instance — JSON requests
const api = axios.create({
  baseURL: 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) handle401();
    if (error.response?.status === 403) handleEmailVerificationRequired(error.response);
    return Promise.reject(error);
  }
);

// Upload API instance — for file uploads (FormData).
// Content-Type is intentionally NOT set here: axios sets it automatically
// when the body is FormData, including the required multipart boundary.
export const uploadApi = axios.create({
  baseURL: 'http://localhost:8000/api',
  headers: {
    Accept: 'application/json',
  },
});

uploadApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

uploadApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) handle401();
    if (error.response?.status === 403) handleEmailVerificationRequired(error.response);
    return Promise.reject(error);
  }
);

export default api;
