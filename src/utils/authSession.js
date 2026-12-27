/* global __WEB_MODE__ */
// Web authentication session state (used when built with `npm run build:web`
// for PHP + MySQL hosting). Keeps CSRF token in memory only (never localStorage).

let _csrfToken = null;
let _webUser = null;

export const AUTH_REQUIRED_EVENT = 'fgsb:auth-required';

export function isWebMode() {
  return typeof __WEB_MODE__ !== 'undefined' && __WEB_MODE__ === true;
}

export function getCsrfToken() {
  return _csrfToken;
}

export function setCsrfToken(token) {
  _csrfToken = token || null;
}

export function getWebUser() {
  return _webUser;
}

export function setWebUser(user) {
  _webUser = user || null;
}

export function clearWebSession() {
  _csrfToken = null;
  _webUser = null;
}

export function csrfHeaders(method = 'GET', extra = {}) {
  const m = String(method || 'GET').toUpperCase();
  const headers = { ...extra };
  if (_csrfToken && m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS') {
    headers['X-CSRF-Token'] = _csrfToken;
  }
  return headers;
}

export async function authFetch(url, options = {}) {
  const method = options.method || 'GET';
  const headers = csrfHeaders(method, {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  });
  return fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });
}

export function notifyAuthRequired() {
  clearWebSession();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_REQUIRED_EVENT));
  }
}
