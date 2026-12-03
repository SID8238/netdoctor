import apiClient from './client';

export async function getHealth(networkId) {
  const response = await apiClient.get(`/networks/${networkId}/health`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getDiagnostics(networkId) {
  const response = await apiClient.get(`/networks/${networkId}/diagnostics`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getAnomalies(networkId) {
  const response = await apiClient.get(`/networks/${networkId}/anomalies`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getRiskScores(networkId) {
  const response = await apiClient.get(`/networks/${networkId}/risk`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getServiceImpact(networkId) {
  const response = await apiClient.get(`/networks/${networkId}/service-impact`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getRecoveryRecommendations(networkId) {
  const response = await apiClient.get(`/networks/${networkId}/recovery`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function simulateQoS(networkId, qosConfig) {
  const response = await apiClient.post(`/networks/${networkId}/qos`, qosConfig);
  return response.data?.data !== undefined ? response.data.data : response.data;
}
