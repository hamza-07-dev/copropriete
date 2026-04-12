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

export const getBudgets = (params = {}) => api.get(`/budgets${toQuery(params) ? `?${toQuery(params)}` : ''}`);
export const getBudget = (id) => api.get(`/budgets/${id}`);
export const createBudget = (data) => api.post('/budgets', data);
export const updateBudget = (id, data) => api.put(`/budgets/${id}`, data);
export const activateBudget = (id, data = {}) => api.post(`/budgets/${id}/activate`, data);
export const closeBudget = (id) => api.post(`/budgets/${id}/close`);
export const getFinanceBalances = () => api.get('/finance/balances');
