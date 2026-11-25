import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiData, apiGet, apiSend, buildUrl } from '@/lib/api-client';
import type {
  AdminDashboard,
  AdminExit,
  AdminMemberDetail,
  AdminMembers,
  AuditEntry,
  CashOverview,
  CurrentUser,
  Deposit,
  DepositStatus,
  Holding,
  HoldingDetail,
  PortfolioSettings,
  Tracker,
  Transaction,
} from '@/types';

// --- account -----------------------------------------------------------------------

export const ME_KEY = ['me'] as const;

export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    // /auth/session answers null (not 401) when signed out, so visitors see no error.
    queryFn: ({ signal }) => apiData<CurrentUser | null>('/auth/session', { signal }),
    staleTime: 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => apiSend<CurrentUser>('POST', '/auth/login', body),
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(ME_KEY, user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('POST', '/auth/logout'),
    onSuccess: () => {
      qc.clear();
      qc.setQueryData(ME_KEY, null);
    },
  });
}

export function useCreatePortfolio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; type: string; contributionAmount: number; dueDay: number; initialUnitPrice: number; startMonth?: string }) =>
      apiSend<{ id: number }>('POST', '/me/portfolios', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ME_KEY }),
  });
}

// --- portfolio admin ---------------------------------------------------------------

const admin = (id: number) => `/portfolios/${id}/admin`;
const pkey = (id: number, ...p: (string | number)[]) => ['p', id, ...p] as const;

/** Same-origin URL for files; links and <img> carry the session cookie. */
export const fileUrl = (path: string) => buildUrl(path);

export const useDashboard = (id: number) => useQuery({ queryKey: pkey(id, 'dashboard'), queryFn: ({ signal }) => apiData<AdminDashboard>(`${admin(id)}/dashboard`, { signal }) });
export const useAdminMembers = (id: number) => useQuery({ queryKey: pkey(id, 'members'), queryFn: ({ signal }) => apiData<AdminMembers>(`${admin(id)}/members`, { signal }) });
export const useMemberDetail = (id: number, membershipId: number) =>
  useQuery({ queryKey: pkey(id, 'member', membershipId), queryFn: ({ signal }) => apiData<AdminMemberDetail>(`${admin(id)}/members/${membershipId}`, { signal }) });
export const useDeposits = (id: number, status: DepositStatus | '') =>
  useQuery({ queryKey: pkey(id, 'deposits', status), queryFn: ({ signal }) => apiData<Deposit[]>(`${admin(id)}/deposits`, { params: { status: status || undefined }, signal }) });
export const useTracker = (id: number, from?: string, to?: string) =>
  useQuery({ queryKey: pkey(id, 'tracker', from ?? '', to ?? ''), queryFn: ({ signal }) => apiData<Tracker>(`${admin(id)}/tracker`, { params: { from, to }, signal }) });
export const useAdminHoldings = (id: number) =>
  useQuery({ queryKey: pkey(id, 'holdings'), queryFn: ({ signal }) => apiData<{ holdings: Holding[]; cash: number; totalValue: number; marketValue: number }>(`${admin(id)}/holdings`, { signal }) });
/** Asset detail comes from the member route, which admins can read too. */
export const useHoldingDetail = (id: number, holdingId: number) =>
  useQuery({ queryKey: pkey(id, 'holding', holdingId), queryFn: ({ signal }) => apiData<HoldingDetail>(`/portfolios/${id}/holdings/${holdingId}`, { signal }) });
export const useTransactions = (id: number) => useQuery({ queryKey: pkey(id, 'transactions'), queryFn: ({ signal }) => apiData<Transaction[]>(`${admin(id)}/transactions`, { signal }) });
export const useCash = (id: number) => useQuery({ queryKey: pkey(id, 'cash'), queryFn: ({ signal }) => apiData<CashOverview>(`${admin(id)}/cash`, { signal }) });
export const useExits = (id: number) => useQuery({ queryKey: pkey(id, 'exits'), queryFn: ({ signal }) => apiData<AdminExit[]>(`${admin(id)}/exits`, { signal }) });
export const useSettings = (id: number) => useQuery({ queryKey: pkey(id, 'settings'), queryFn: ({ signal }) => apiData<PortfolioSettings>(`${admin(id)}/settings`, { signal }) });
export const useAudit = (id: number, action: string, before?: string) =>
  useQuery({
    queryKey: pkey(id, 'audit', action, before ?? ''),
    queryFn: ({ signal }) => apiGet<{ data: AuditEntry[]; meta: { hasMore: boolean; nextBefore: string | null } }>(`${admin(id)}/audit`, { params: { action: action || undefined, before, limit: 50 }, signal }),
  });

/**
 * Every admin write goes through here. Afterwards all of this portfolio's
 * queries refetch, because one change (a deposit, a trade) moves NAV,
 * cash and every member's numbers at once.
 */
export interface AdminActionInput {
  method: 'POST' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
}

export function useAdminAction(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: AdminActionInput) => apiSend<unknown>(method, `${admin(id)}${path}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['p', id] }),
  });
}

export const reportUrl = (id: number, month: string, format: 'pdf' | 'xlsx', membershipId?: number) =>
  buildUrl(`${admin(id)}/reports/statement`, { month, format, membershipId });
export const screenshotUrl = (id: number, depositId: number) => buildUrl(`/portfolios/${id}/deposits/${depositId}/screenshot`);
export const documentUrl = (id: number, holdingId: number, docId: number) => buildUrl(`/portfolios/${id}/holdings/${holdingId}/documents/${docId}`);
