import api from './api';

export const getUsers        = (page = 1) => api.get(`/users?page=${page}`);
export const getPrestataires = ()          => api.get('/users?role=prestataire&per_page=200');
export const getUser    = (id)        => api.get(`/users/${id}`);
export const createUser = (data)      => api.post('/users', data);
export const updateUser = (id, data)  => api.put(`/users/${id}`, data);
export const deleteUser = (id)        => api.delete(`/users/${id}`);
export const getRoles   = ()          => api.get('/roles');

export async function getAllUsers() {
  const first = await getUsers(1);
  const paginated = first.data.data;
  const items = [...(paginated?.data || [])];
  const totalPages = paginated?.last_page || 1;

  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) => getUsers(index + 2))
    );

    rest.forEach(({ data }) => {
      items.push(...(data.data?.data || []));
    });
  }

  return items;
}
