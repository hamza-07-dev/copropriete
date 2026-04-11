import api from './api';

export const getDepenses   = (page = 1) => api.get(`/depenses?page=${page}`);
export const getDepense    = (id)        => api.get(`/depenses/${id}`);
export const createDepense = (data)      => api.post('/depenses', data);
export const updateDepense = (id, data)  => api.put(`/depenses/${id}`, data);
export const deleteDepense = (id)        => api.delete(`/depenses/${id}`);
