// Single source of truth for the backend URL.
// Dev:  VITE_API_URL=http://localhost:5001  (set in .env)
// Prod: VITE_API_URL=''  (set in .env.production) — requests become relative
//       and nginx routes /api/* to the backend container internally.
export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:5001';
