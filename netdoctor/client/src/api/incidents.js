import apiClient from './client';

export async function getIncidents(networkId, params = {}) {
  const response = await apiClient.get(`/networks/${networkId}/incidents`, { params });
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getIncident(networkId, incidentId) {
  const response = await apiClient.get(`/networks/${networkId}/incidents/${incidentId}`);
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getMetrics(networkId, params = {}) {
  const response = await apiClient.get(`/networks/${networkId}/metrics`, { params });
  return response.data?.data !== undefined ? response.data.data : response.data;
}

export async function getReport(networkId, params = {}) {
  const response = await apiClient.get(`/networks/${networkId}/reports`, { params });
  return response.data?.data !== undefined ? response.data.data : response.data;
}
