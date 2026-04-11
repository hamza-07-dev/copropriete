import api from './api';

export const createLocation = (data) => api.post('/locations', data);
export const deleteLocation = (id) => api.delete(`/locations/${id}`);
