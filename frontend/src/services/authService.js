import api from './api';

/**
 * POST /login
 * Returns { requires_email_verification, email }
 */
export async function login(email, password) {
  const { data } = await api.post('/login', { email, password });
  return data;
}

/**
 * POST /register
 * Returns { token, user }
 */
export async function register(name, email, password, password_confirmation, role) {
  const { data } = await api.post('/register', { name, email, password, password_confirmation, role });
  return data;
}

export async function verifyEmailCode(email, code) {
  const { data } = await api.post('/auth/verify-email-code', { email, code });
  return data;
}

export async function resendEmailCode(email) {
  const { data } = await api.post('/auth/resend-email-code', { email });
  return data;
}

/**
 * POST /forgot-password
 * Always returns a generic confirmation message for valid email input.
 */
export async function forgotPassword(email) {
  const { data } = await api.post('/forgot-password', { email });
  return data;
}

/**
 * POST /reset-password
 * Resets the password with the token received by email.
 */
export async function resetPassword({ token, email, password, password_confirmation }) {
  const { data } = await api.post('/reset-password', {
    token,
    email,
    password,
    password_confirmation,
  });
  return data;
}

/**
 * POST /logout  (requires Bearer token — attached automatically by api.js)
 * Returns the server confirmation message.
 */
export async function logout() {
  const { data } = await api.post('/logout');
  return data;
}

/**
 * GET /profile  (requires Bearer token — attached automatically by api.js)
 * Returns the authenticated user object.
 */
export async function getMe() {
  const { data } = await api.get('/profile');
  return data;
}
