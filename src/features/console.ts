import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiData, apiGet, apiSend } from '@/lib/api-client';
import type { AuditEntry, ConsoleGroup, GroupCandidate, MemberRole, MyGroup, ConsolePermission, ConsoleRole, ConsoleStats, ConsoleUserDetail, ConsoleUsersPage, RoleRef, UserStatus } from '@/types';
import { ME_KEY, useMe } from './api';

export const PERM = {
  DASHBOARD_VIEW: 'dashboard.view',
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_APPROVE: 'users.approve',
  USERS_UPDATE: 'users.update',
  USERS_DELETE: 'users.delete',
  ROLES_VIEW: 'roles.view',
  ROLES_MANAGE: 'roles.manage',
  GROUPS_CREATE: 'groups.create',
  GROUPS_VIEW_ALL: 'groups.view_all',
  GROUPS_ASSIGN_ROLES: 'groups.assign_roles',
  GROUPS_ADD_MEMBERS: 'groups.add_members',
  AUDIT_VIEW: 'audit.view',
} as const;

export function useCan() {
  const me = useMe().data;
  const set = new Set(me?.permissions ?? []);
  const isAdmin = me?.role?.key === 'admin';
  return (permission: string) => isAdmin || set.has(permission);
}

const C = '/admin';
const ckey = (...p: (string | number | undefined)[]) => ['console', ...p] as const;

export const useMyGroups = () => useQuery({ queryKey: ckey('my-groups'), queryFn: ({ signal }) => apiData<MyGroup[]>(`${C}/my-groups`, { signal }) });

export function useSetGroupRole(portfolioId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ membershipId, role }: { membershipId: number; role: MemberRole }) => apiSend('PATCH', `${C}/groups/${portfolioId}/members/${membershipId}`, { role }),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['p', portfolioId] }), qc.invalidateQueries({ queryKey: ['console'] }), qc.invalidateQueries({ queryKey: ME_KEY })]),
  });
}

export const useGroupCandidates = (portfolioId: number, search: string, enabled: boolean) =>
  useQuery({
    queryKey: ckey('candidates', portfolioId, search),
    queryFn: ({ signal }) => apiData<GroupCandidate[]>(`${C}/groups/${portfolioId}/candidates`, { params: { search: search || undefined }, signal }),
    enabled,
    placeholderData: (prev) => prev,
  });

export type AddMemberResult = { data: { status: 'added' | 'pending'; userId: number } };

export function useAddGroupMember(portfolioId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body }: { path: '/members' | '/members/new'; body: unknown }) => apiSend<AddMemberResult>('POST', `${C}/groups/${portfolioId}${path}`, body),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['p', portfolioId] }), qc.invalidateQueries({ queryKey: ['console'] })]),
  });
}

export const GROUP_ROLE_LABEL: Record<MemberRole, string> = { ADMIN: 'Manager', LEADER: 'Leader', MEMBER: 'Investor' };

export const useConsoleStats = (enabled = true) => useQuery({ queryKey: ckey('stats'), queryFn: ({ signal }) => apiData<ConsoleStats>(`${C}/stats`, { signal }), enabled });

export interface UserFilter {
  status: UserStatus | '';
  search: string;
  roleId: number | '';
  offset: number;
}

export const useConsoleUsers = (f: UserFilter) =>
  useQuery({
    queryKey: ckey('users', f.status, f.search, f.roleId, f.offset),
    queryFn: ({ signal }) => apiGet<ConsoleUsersPage>(`${C}/users`, { params: { status: f.status || undefined, search: f.search || undefined, roleId: f.roleId || undefined, offset: f.offset, limit: 50 }, signal }),
    placeholderData: (prev) => prev,
  });

export const useUserCounts = (enabled = true) =>
  useQuery({
    queryKey: ckey('users', 'counts'),
    queryFn: async ({ signal }) => (await apiGet<ConsoleUsersPage>(`${C}/users`, { params: { limit: 1 }, signal })).meta.counts,
    enabled,
  });

export const useConsoleUser = (id: number) => useQuery({ queryKey: ckey('user', id), queryFn: ({ signal }) => apiData<ConsoleUserDetail>(`${C}/users/${id}`, { signal }) });
export const useRoles = (enabled = true) => useQuery({ queryKey: ckey('roles'), queryFn: ({ signal }) => apiData<ConsoleRole[]>(`${C}/roles`, { signal }), enabled });
export const useAssignableRoles = () => useQuery({ queryKey: ckey('roles', 'assignable'), queryFn: ({ signal }) => apiData<(RoleRef & { description: string | null })[]>(`${C}/roles/assignable`, { signal }) });
export const usePermissions = () => useQuery({ queryKey: ckey('permissions'), queryFn: ({ signal }) => apiData<ConsolePermission[]>(`${C}/permissions`, { signal }) });
export const useAllGroups = (search: string, enabled = true) =>
  useQuery({ queryKey: ckey('groups', search), queryFn: ({ signal }) => apiData<ConsoleGroup[]>(`${C}/groups`, { params: { search: search || undefined }, signal }), enabled });
export const useConsoleAudit = (action: string, before?: string) =>
  useQuery({
    queryKey: ckey('audit', action, before),
    queryFn: ({ signal }) => apiGet<{ data: AuditEntry[]; meta: { hasMore: boolean; nextBefore: string | null } }>(`${C}/audit`, { params: { action: action || undefined, before, limit: 50 }, signal }),
  });

export function useConsoleAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PATCH' | 'DELETE'; path: string; body?: unknown }) => apiSend<unknown>(method, `${C}${path}`, body),
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ['console'] }), qc.invalidateQueries({ queryKey: ME_KEY })]);
    },
  });
}

export interface MailStatus {
  mode: 'smtp' | 'outbox';
  host: string | null;
  from: string;
  outboxDir: string | null;
}
export interface MailTestResult {
  ok: boolean;
  mode: 'smtp' | 'outbox';
  to: string;
  file?: string | null;
  error?: string;
}

export const useMailStatus = (enabled: boolean) => useQuery({ queryKey: ckey('mail'), queryFn: ({ signal }) => apiData<MailStatus>(`${C}/mail`, { signal }), enabled });
export const useMailTest = () => useMutation({ mutationFn: () => apiSend<MailTestResult>('POST', `${C}/mail/test`) });
