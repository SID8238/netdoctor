import apiClient from './client';

export async function getNetworks() {
  const response = await apiClient.get('/networks');
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getNetwork(id) {
  const response = await apiClient.get(`/networks/${id}`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function createNetwork(networkData) {
  const response = await apiClient.post('/networks', networkData);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function updateNetwork(id, networkData) {
  const response = await apiClient.put(`/networks/${id}`, networkData);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function deleteNetwork(id) {
  const response = await apiClient.delete(`/networks/${id}`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function resetDemo() {
  const response = await apiClient.post('/networks/reset-demo');
  return response.data?.data !== undefined ? response.data.data : response.data;
}
