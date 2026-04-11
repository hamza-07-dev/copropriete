import api from './api';

function toQuery(params = {}) {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, value);
    }
  });

  return search.toString();
}

export const getCharges = (params = {}) => api.get(`/charges${toQuery(params) ? `?${toQuery(params)}` : ''}`);
export const getCharge = (id) => api.get(`/charges/${id}`);
export const createCharge = (data) => api.post('/charges', data);
export const updateCharge = (id, data) => api.put(`/charges/${id}`, data);
export const deleteCharge = (id) => api.delete(`/charges/${id}`);
export const getChargeTemplates = (params = {}) => api.get(`/charge-templates${toQuery(params) ? `?${toQuery(params)}` : ''}`);
