export const config = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '/api/admin/v1').replace(/\/+$/, ''),
  memberAppUrl: (import.meta.env.VITE_MEMBER_APP_URL || 'http://localhost:5173').replace(/\/+$/, ''),
} as const;
