import api, { uploadApi } from './api';

export const getDocuments   = (page = 1, perPage = 20) => api.get(`/documents?page=${page}&per_page=${perPage}`);
export const getDocument    = (id)        => api.get(`/documents/${id}`);
export const createDocument = (data)      => uploadApi.post('/documents', data);
export const updateDocument = (id, data)  => api.put(`/documents/${id}`, data);
export const deleteDocument = (id)        => api.delete(`/documents/${id}`);
export const downloadDocument = (id)      => api.get(`/documents/${id}/download`, { responseType: 'blob' })
  .catch(async (error) => {
    if (error.response?.data) {
      try {
        const text = await error.response.data.text();
        console.error('Document download error:', text);
      } catch (inner) {
        console.error('Document download error reading blob:', inner);
      }
    }
    throw error;
  });
