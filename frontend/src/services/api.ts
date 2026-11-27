import axios from 'axios';
import { firebaseAuth } from '@/config/firebase';

const rawApiBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
export const API_BASE_URL = rawApiBase ? rawApiBase.replace(/\/+$/, '') : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  // Prefer a fresh Firebase ID token when a Firebase session is active
  const firebaseUser = firebaseAuth.currentUser;
  if (firebaseUser) {
    const idToken = await firebaseUser.getIdToken();
    localStorage.setItem('o2a_token', idToken);
    config.headers.Authorization = `Bearer ${idToken}`;
    return config;
  }

  const token = localStorage.getItem('o2a_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url ?? '');
    if (
      status === 401 &&
      !requestUrl.includes('/auth/login') &&
      !requestUrl.includes('/auth/firebase')
    ) {
      localStorage.removeItem('o2a_token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
