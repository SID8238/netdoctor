import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Response interceptor for unified response handling and error normalization
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const errorData = error.response?.data;
    let errorMessage = 'An unexpected network error occurred';

    if (typeof errorData?.message === 'string') {
      errorMessage = errorData.message;
    } else if (typeof errorData?.error?.message === 'string') {
      errorMessage = errorData.error.message;
    } else if (typeof errorData?.error === 'string') {
      errorMessage = errorData.error;
    } else if (typeof error.message === 'string') {
      errorMessage = error.message;
    }

    const customError = {
      message: errorMessage,
      status: error.response?.status,
      code: errorData?.error?.code || errorData?.code || 'NETWORK_ERROR',
      details: errorData?.error?.details || errorData?.details || null,
      data: errorData,
    };
    console.error('[API Error]:', customError);
    return Promise.reject(customError);
  }
);

export default apiClient;
