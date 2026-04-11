import api from './api';

export const getImmeubles   = (page = 1) => api.get(`/immeubles?page=${page}`);
export const getImmeuble    = (id)        => api.get(`/immeubles/${id}`);
export const createImmeuble = (data)      => api.post('/immeubles', data);
export const updateImmeuble = (id, data)  => api.put(`/immeubles/${id}`, data);
export const deleteImmeuble = (id)        => api.delete(`/immeubles/${id}`);
export const getImmeubleTotal = ()        => api.get('/immeubles?per_page=1');
