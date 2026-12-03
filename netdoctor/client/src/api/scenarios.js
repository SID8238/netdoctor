import apiClient from './client';

export async function getScenarios(networkId) {
  const response = await apiClient.get(`/networks/${networkId}/scenarios`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function createScenario(networkId, scenarioData) {
  const response = await apiClient.post(`/networks/${networkId}/scenarios`, scenarioData);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getScenario(networkId, scenarioId) {
  const response = await apiClient.get(`/networks/${networkId}/scenarios/${scenarioId}`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function deleteScenario(networkId, scenarioId) {
  const response = await apiClient.delete(`/networks/${networkId}/scenarios/${scenarioId}`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}
