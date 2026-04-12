import api from './api';

export const getIncidents  = (page = 1, perPage = 20) => api.get(`/incidents?page=${page}&per_page=${perPage}`);
export const getIncident   = (id)        => api.get(`/incidents/${id}`);
export const createIncident = (payload)  => api.post('/incidents', payload);
export const updateIncident = (id, data) => api.put(`/incidents/${id}`, data);
export const deleteIncident = (id)       => api.delete(`/incidents/${id}`);
export const affecterIncident = (id, data) => api.put(`/incidents/${id}/affecter`, data);
export const resoudreIncident = (id, data) => api.put(`/incidents/${id}/resoudre`, data);
export const addIntervention  = (id, data) => api.post(`/incidents/${id}/interventions`, data);
export const validateIntervention = (incidentId, interventionId, data = {}) =>
  api.put(`/incidents/${incidentId}/interventions/${interventionId}/validate`, data);
export const rejectIntervention = (incidentId, interventionId, data = {}) =>
  api.put(`/incidents/${incidentId}/interventions/${interventionId}/reject`, data);

export const getLots       = (page = 1, perPage = 200) => api.get(`/lots?page=${page}&per_page=${perPage}`);
