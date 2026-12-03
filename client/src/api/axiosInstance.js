/**
 * axiosInstance.js — Global Axios instance with interceptors.
 *
 * Access token is stored in memory (not localStorage) for security.
 * On 401, the interceptor silently refreshes via the httpOnly cookie
 * refresh token, then replays the original request.
 */
import axios from 'axios';
import { API_BASE } from '../utils/constants.js';

// In-memory token store — cleared on tab close (intentional)
let accessToken = null;

export const setAccessToken  = (token) => { accessToken = token; };
export const clearAccessToken = ()     => { accessToken = null; };
export const getAccessToken  = ()      => accessToken;

const instance = axios.create({
  baseURL:        API_BASE,
  withCredentials: true,     // needed for the httpOnly refresh token cookie
  timeout:        15000,
});

// ── Request interceptor — attach access token ─────────────────────────────
instance.interceptors.request.use(
  (config) => {
    if (accessToken) {
      config.headers['Authorization'] = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor — handle 401, refresh token ─────────────────────
let isRefreshing = false;
let failedQueue  = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else       prom.resolve(token);
  });
  failedQueue = [];
};

instance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url.includes('/auth/refresh') &&
      !originalRequest.url.includes('/auth/login')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers['Authorization'] = `Bearer ${token}`;
          return instance(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${API_BASE}/auth/refresh`,
          {},
          { withCredentials: true }
        );
        const newToken = data.data.accessToken;
        setAccessToken(newToken);
        processQueue(null, newToken);
        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return instance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearAccessToken();
        // Redirect to login — the AuthContext will handle cleanup
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default instance;
