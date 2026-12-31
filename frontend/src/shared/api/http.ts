import axios from 'axios';

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'
).replace(/\/+$/, '');

const http = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  withCredentials: true,
});

http.interceptors.response.use(
  (r) => r,
  (error) => {
    if (
      error.response?.status === 401 &&
      typeof window !== 'undefined' &&
      !['/login', '/register', '/tasks', '/'].includes(window.location.pathname)
    ) {
      window.dispatchEvent(new Event('auth-unauthorized'));
    }
    return Promise.reject(error);
  },
);

export default http;
