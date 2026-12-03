import apiClient from './client';

export async function sendPacket(networkId, packetParams) {
  const response = await apiClient.post(`/networks/${networkId}/packets`, packetParams);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function simulateTraffic(networkId, trafficParams) {
  const response = await apiClient.post(`/networks/${networkId}/simulate`, trafficParams);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function applyFailure(networkId, failureParams) {
  const response = await apiClient.post(`/networks/${networkId}/failures`, failureParams);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function whatIfSimulation(networkId, whatIfParams) {
  const response = await apiClient.post(`/networks/${networkId}/what-if`, whatIfParams);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function applyRecovery(networkId, recoveryParams) {
  const response = await apiClient.post(`/networks/${networkId}/recovery`, recoveryParams);
  return response.data?.data !== undefined ? response.data.data : response.data;
}
