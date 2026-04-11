import api from './api';

export const getResidents = () => api.get('/resident-accounts');
export const assignResident = (userId, payload) => api.put(`/resident-accounts/${userId}/assignment`, payload);
export const unlinkResident = (userId) => api.delete(`/resident-accounts/${userId}/assignment`);

export const getImmeubles = (page = 1) => api.get(`/immeubles?page=${page}`);
export const getLots = (page = 1) => api.get(`/lots?page=${page}`);

async function getAllPages(fetcher) {
  const first = await fetcher(1);
  const paginated = first.data.data;
  const items = [...(paginated?.data || [])];
  const totalPages = paginated?.last_page || 1;

  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) => fetcher(index + 2))
    );

    rest.forEach(({ data }) => {
      items.push(...(data.data?.data || []));
    });
  }

  return items;
}

export const getAllImmeubles = () => getAllPages(getImmeubles);
export const getAllLots = () => getAllPages(getLots);
