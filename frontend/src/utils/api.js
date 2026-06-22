const API_BASE_URL = 'http://localhost:5001/api';

export function getAuthToken() {
  return localStorage.getItem('iated_token');
}

export function authHeaders(extra = {}) {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra
  };
}

export const fetchFilteredGridData = async (searchString, filterState) => {
  try {
    const queryParams = new URLSearchParams({
      search: searchString,
      ...filterState
    }).toString();

    const response = await fetch(`${API_BASE_URL}/incidents?${queryParams}`);
    if (!response.ok) throw new Error(`Server responded with status: ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error("Error connecting to Express data engine:", error);
    return [];
  }
};

export const fetchUserPending = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/user/pending`, {
      headers: authHeaders()
    });
    if (!response.ok) return [];
    return await response.json();
  } catch {
    return [];
  }
};
