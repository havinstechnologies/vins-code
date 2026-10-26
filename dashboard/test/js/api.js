// API client: Bearer token (kept in sessionStorage for this tab only), CSRF header, JSON errors.
import { API_BASE } from './config.js';

const KEY = 'ci_token';
export const auth = {
  get token() { return sessionStorage.getItem(KEY); },
  set(t) { if (t) sessionStorage.setItem(KEY, t); },
  clear() { sessionStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(status, message, code, details) { super(message); this.status = status; this.code = code; this.details = details; }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export async function api(method, path, body, { quiet401 = false } = {}) {
  const headers = { 'X-Requested-With': 'CloudInit' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  let res;
  // Abort hung requests so the UI never waits forever (AI generation can take a few minutes).
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), path.includes('/generate') ? 300000 : 30000);
  try {
    res = await fetch(API_BASE + '/api' + path, {
      method, headers, credentials: 'omit', body: body !== undefined ? JSON.stringify(body) : undefined, signal: ctrl.signal,
    });
  } catch (e) {
    throw new ApiError(0, e.name === 'AbortError' ? 'The server took too long to respond. Please try again.' : 'Network problem - please check your connection and try again.', 'network');
  } finally { clearTimeout(timer); }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error || {};
    if (res.status === 401 && !quiet401 && path !== '/auth/login' && path !== '/auth/sso') { auth.clear(); onUnauthorized(); }
    throw new ApiError(res.status, e.message || `Request failed (${res.status}).`, e.code, e.details);
  }
  if (data?.token) auth.set(data.token);
  return data;
}

export const get = (p, o) => api('GET', p, undefined, o);
export const post = (p, b = {}) => api('POST', p, b);
export const put = (p, b = {}) => api('PUT', p, b);
export const del = (p) => api('DELETE', p);
export const qs = (o) => {
  const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return s.toString() ? `?${s}` : '';
};
