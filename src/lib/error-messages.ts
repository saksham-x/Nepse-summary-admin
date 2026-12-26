import { ApiError, CLIENT_ERROR } from './api-client';

export interface FriendlyError {
  title: string;
  description: string;
}

export function describeError(error: unknown): FriendlyError {
  if (!(error instanceof ApiError)) return { title: 'Something went wrong', description: 'An unexpected error occurred in the app.' };
  switch (error.code) {
    case CLIENT_ERROR.NETWORK_ERROR:
      return { title: 'API unreachable', description: 'Could not connect to mero-investment-api. Check that the backend is running (npm run dev in mero-investment-api).' };
    case CLIENT_ERROR.INVALID_RESPONSE:
      return { title: 'Unexpected response', description: `${error.message}. Check VITE_API_BASE_URL and the dev proxy target.` };
    case 'INVALID_CREDENTIALS':
      return { title: 'Could not sign in', description: error.message };
    case 'UNAUTHENTICATED':
      return { title: 'Signed out', description: 'Please log in again.' };
    case 'ACCOUNT_PENDING':
      return { title: 'Waiting for approval', description: 'An admin still needs to approve your account.' };
    case 'ACCOUNT_REJECTED':
    case 'ACCOUNT_SUSPENDED':
      return { title: 'Account not active', description: error.message };
    case 'READ_ONLY':
      return { title: 'Read-only', description: 'You are viewing this portfolio in support mode. Nothing can be changed.' };
    case 'FORBIDDEN':
    case 'PORTFOLIO_SUSPENDED':
      return { title: 'Not allowed', description: error.message };
    case 'NOT_FOUND':
      return { title: 'Not found', description: error.message };
    case 'INVALID_STATE':
      return { title: "Can't do that right now", description: error.message };
    case 'FILE_REJECTED':
    case 'PAYLOAD_TOO_LARGE':
      return { title: 'File not accepted', description: error.message };
    case 'DATABASE_ERROR':
      return { title: 'Database unavailable', description: 'The backend cannot reach its database right now.' };
    case 'RATE_LIMITED':
      return { title: 'Too many requests', description: 'Please wait a moment before trying again.' };
    case 'VALIDATION_ERROR':
      return { title: 'Check the form', description: error.details?.issues?.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join('; ') || error.message };
    default:
      return { title: 'Request failed', description: error.message };
  }
}
