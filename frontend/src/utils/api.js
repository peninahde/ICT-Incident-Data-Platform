// /app/frontend/src/utils/api.js

const API_BASE_URL = 'http://localhost:5001/api';

/**
 * Sends unified parameters across port 5001 to your query loop matrix.
 * @param {Object} currentFilters - An object tracking active query states.
 */
export const fetchFilteredData = async (currentFilters) => {
  try {
    // Automatically parses { search: 'foo', optionB: true } into ?search=foo&optionB=true
    const queryString = new URLSearchParams(currentFilters).toString();
    
    const response = await fetch(`${API_BASE_URL}/data?${queryString}`);
    if (!response.ok) {
      throw new Error(`Server responded with status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error("Error linking to backend engine pipeline:", error);
    return []; // Return safe empty array fallback so your UI components don't crash!
  }
};