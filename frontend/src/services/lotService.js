import api from './api';

export const getLots     = (page = 1) => api.get(`/lots?page=${page}`);
export const getLot      = (id)        => api.get(`/lots/${id}`);
export const createLot   = (data)      => api.post('/lots', data);
export const updateLot   = (id, data)  => api.put(`/lots/${id}`, data);
export const deleteLot   = (id)        => api.delete(`/lots/${id}`);
export const affecterLot = (id, data)  => api.post(`/lots/${id}/affecter`, data);
export const libererLot  = (id)        => api.post(`/lots/${id}/liberer`);
export const getLotsByImmeuble = (immId) => api.get(`/immeubles/${immId}/lots`);
