export const config = {
  /** Base URL of nepse-api's versioned API, without a trailing slash. */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, ''),
  /** The public/member site, linked for sign-up and the member view. */
  memberAppUrl: (import.meta.env.VITE_MEMBER_APP_URL || 'http://localhost:5173').replace(/\/+$/, ''),
} as const;
