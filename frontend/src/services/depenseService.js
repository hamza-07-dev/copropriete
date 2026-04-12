import api from './api';

export const getDepenses = (page = 1, filters = {}) => {
  const params = new URLSearchParams({ page });
  if (filters.search)      params.append('search', filters.search);
  if (filters.budget_id)   params.append('budget_id', filters.budget_id);
  if (filters.immeuble_id) params.append('immeuble_id', filters.immeuble_id);
  if (filters.per_page)    params.append('per_page', filters.per_page);
  return api.get(`/depenses?${params.toString()}`);
};

export const getDepense = (id) => api.get(`/depenses/${id}`);

// Prestataire receipt area — dedicated endpoints with no role restriction
export const getMyReceipts = () => api.get('/prestataire/receipts');

export const downloadMyReceipt = async (id) => {
  const response = await api.get(`/prestataire/receipts/${id}/download`, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `recu-paiement-DEP-${String(id).padStart(5, '0')}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

// Admin/comptable — depense payment and receipt download from depenses area
export const payDepense = (id) => api.post(`/depenses/${id}/pay`);

export const downloadReceipt = async (id) => {
  const response = await api.get(`/depenses/${id}/receipt`, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `recu-paiement-DEP-${String(id).padStart(5, '0')}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
