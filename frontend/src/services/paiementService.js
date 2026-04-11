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

export const getPaiements = (params = {}) => api.get(`/paiements${toQuery(params) ? `?${toQuery(params)}` : ''}`);
export const getPaiement = (id) => api.get(`/paiements/${id}`);
export const getFinancePayers = () => api.get('/finance-payers');
export const createPaiement = (data) => api.post('/paiements', data);
export const updatePaiement = (id, data) => api.put(`/paiements/${id}`, data);
export const deletePaiement = (id) => api.delete(`/paiements/${id}`);
export const createStripeCheckout = (data) => api.post('/paiements/stripe/checkout', data);
export const confirmStripeCheckout = (sessionId) => api.post('/paiements/stripe/confirm', { session_id: sessionId });
