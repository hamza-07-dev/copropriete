import api, { uploadApi } from './api';

export const getProfile = () => api.get('/profile');

export const getProfileDetails = () => api.get('/profile/details');

export const updateProfile = (data) => api.put('/profile', data);

export const uploadProfilePhoto = (file) => {
  const formData = new FormData();
  formData.append('photo', file);
  return uploadApi.post('/profile/photo', formData);
};

export const submitVerification = (cinRecto, cinVerso) => {
  const formData = new FormData();
  formData.append('cin_recto', cinRecto);
  formData.append('cin_verso', cinVerso);
  return uploadApi.post('/profile/verification-submit', formData);
};

// Admin verification endpoints
export const getVerifications = (params = {}) =>
  api.get('/admin/verifications', { params });

export const getVerificationDetail = (userId) =>
  api.get(`/admin/verifications/${userId}`);

export const approveVerification = (userId) =>
  api.put(`/admin/verifications/${userId}/approve`);

export const rejectVerification = (userId, reason) =>
  api.put(`/admin/verifications/${userId}/reject`, { reason });

/** Returns a URL string for the CIN image (streamed via auth-protected API). */
export const cinImageUrl = (userId, type) =>
  `http://localhost:8000/api/admin/verifications/${userId}/cin/${type}`;
