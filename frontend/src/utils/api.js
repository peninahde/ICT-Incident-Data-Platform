// frontend/src/utils/api.js
const API_BASE_URL = 'http://localhost:5001/api';

/**
 * Packs up search strings and active filter code values and ships them to port 5001.
 * @param {string} searchString - Main text grid search input query
 * @param {Object} filterState - Active column selection key-value parameters
 */
export const fetchFilteredGridData = async (searchString, filterState) => {
  try {
    // 🔗 Merge your text search and your chosen sub-options into a single query package
    const queryParams = new URLSearchParams({
      search: searchString,
      ...filterState
    }).toString();

    const response = await fetch(`${API_BASE_URL}/data?${queryParams}`);
    
    if (!response.ok) {
      throw new Error(`Server responded with status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error connecting to Express data engine:", error);
    return []; // Safe fallback so your high-density table grid doesn't crash on network failure
  }
};