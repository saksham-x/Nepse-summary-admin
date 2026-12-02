import { StatusBadge, type Status } from '@/components/ui/StatusBadge';
import type { RoleRef, UserStatus } from '@/types';

const USER_STATUS: Record<UserStatus, [Status, string]> = {
  PENDING: ['warning', 'Pending approval'],
  ACTIVE: ['good', 'Active'],
  SUSPENDED: ['critical', 'Suspended'],
  REJECTED: ['neutral', 'Rejected'],
};

export const UserStatusBadge = ({ status }: { status: UserStatus }) => <StatusBadge status={USER_STATUS[status][0]}>{USER_STATUS[status][1]}</StatusBadge>;

export function RoleChip({ role }: { role: RoleRef | null }) {
  if (!role) return <span className="text-xs text-ink-3">No role</span>;
  const tone = role.key === 'admin' ? 'border-critical/40 bg-critical/10' : role.key === 'manager' ? 'border-accent/40 bg-accent/10' : 'border-line bg-surface-2';
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium text-ink-1 ${tone}`}>{role.name}</span>;
}
