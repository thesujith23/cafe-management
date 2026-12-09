import axios from 'axios';
import toast from 'react-hot-toast';

const backendUrl = import.meta.env.VITE_BACKEND_URL?.replace(/\/+$/, '');

// Every service in apiServices.js passes a path that starts at the API root
// (e.g. '/tables/token/...'), and the Express app mounts all routes under /api.
// The Vite dev server proxies /api -> http://localhost:5000.
const api = axios.create({
  baseURL: backendUrl ? `${backendUrl}/api` : '/api',
  withCredentials: true,
});

const isAuthProbe = (url = '') => url.startsWith('/auth/');

// The session cookie is the preferred proof of sign-in, but the client and the API can
// sit on two different hosts (Render static site + Render web service). A browser that
// blocks cross-site cookies then drops every request back to 401. Keeping the same JWT
// in localStorage and sending it as a Bearer token makes sign-in survive that.
const SESSION_KEY = 'lw:session';

export const readStoredToken = () => {
  try {
    return window.localStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
};

export const saveStoredToken = (token) => {
  try {
    if (token) window.localStorage.setItem(SESSION_KEY, token);
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Private mode: the cookie still works, the fallback simply is not remembered.
  }
};

export const clearStoredToken = () => saveStoredToken('');

api.interceptors.request.use((request) => {
  const token = readStoredToken();
  if (token) request.headers.Authorization = `Bearer ${token}`;
  return request;
});

// Callers read the API payload directly (`res.success`, `res.data`, `res.message`),
// so hand back response.data instead of the full axios response object.
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';

    // A session that expired mid-shift should take the user back to sign-in rather
    // than leaving an empty console on screen.
    if (status === 401 && !isAuthProbe(url) && typeof window !== 'undefined') {
      clearStoredToken();
      window.dispatchEvent(new Event('lw:session-expired'));
    }

    // Say what happened once, instead of letting every caller invent its own copy.
    if (status === 429) {
      const message = error.response?.data?.message || 'That was a lot at once — give it a moment.';
      toast.error(message, { id: 'rate-limited' });
    }

    return Promise.reject(error);
  },
);

export default api;
