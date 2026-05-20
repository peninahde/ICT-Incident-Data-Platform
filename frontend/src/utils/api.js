// frontend/src/utils/api.js
const API_BASE_URL = 'http://localhost:5001/api';

/**
 * Packs up search strings and active filter text values and streams them to your loop engine.
 * @param {string} searchString - Omni-search filter input query
 * @param {Object} filterState - Active column text parameters (e.g. { country: 'Israel' })
 */
export const fetchFilteredGridData = async (searchString, filterState) => {
  try {
    const queryParams = new URLSearchParams({
      search: searchString,
      ...filterState
    }).toString();

    // 🚀 Fixed endpoint path to match your backend app.get('/api/incidents') mapping configuration
    const response = await fetch(`${API_BASE_URL}/incidents?${queryParams}`);
    
    if (!response.ok) {
      throw new Error(`Server responded with status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error connecting to Express data engine:", error);
    return []; // Fallback prevent layout crash
  }
};