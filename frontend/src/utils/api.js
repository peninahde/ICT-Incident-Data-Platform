import { API_BASE } from '../config';
const API_BASE_URL = `${API_BASE}/api`;

// Use this wherever a user-supplied URL is rendered as an <a href>.
// Blocks javascript:, data:, and other non-http(s) schemes.
export const safeUrl = (url) =>
  url && /^https?:\/\//i.test(String(url).trim()) ? String(url).trim() : '#';

// Reads the CSRF token from the non-HttpOnly iated_csrf cookie (double-submit pattern).
export function getCsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)iated_csrf=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

// Headers for mutating requests (POST / PUT / DELETE).
// The session cookie is sent automatically by the browser via credentials: 'include'.
export function csrfHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    'X-CSRF-Token': getCsrfToken(),
    ...extra
  };
}

export const fetchFilteredGridData = async (searchString, filterState) => {
  try {
    const queryParams = new URLSearchParams({
      search: searchString,
      ...filterState
    }).toString();
    const response = await fetch(`${API_BASE_URL}/incidents?${queryParams}`, {
      credentials: 'include'
    });
    if (!response.ok) throw new Error(`Server responded with status: ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('Error connecting to Express data engine:', error);
    return [];
  }
};

export const fetchUserPending = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/user/pending`, {
      credentials: 'include'
    });
    if (!response.ok) return [];
    return await response.json();
  } catch {
    return [];
  }
};
