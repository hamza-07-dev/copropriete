import api from './api';

export const getAnnonces   = (page = 1) => api.get(`/annonces?page=${page}`);
export const getAnnonce    = (id)        => api.get(`/annonces/${id}`);
export const createAnnonce = (data)      => api.post('/annonces', data);
export const updateAnnonce = (id, data)  => api.put(`/annonces/${id}`, data);
export const deleteAnnonce = (id)        => api.delete(`/annonces/${id}`);
