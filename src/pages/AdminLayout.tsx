import { Link, Outlet, useLocation, useNavigate, useOutletContext, useParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Spinner';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorState } from '@/components/ui/States';
import { NavTabs, type NavTabItem } from '@/components/ui/Tabs';
import { config } from '@/config';
import { useDashboard, useMe } from '@/features/api';
import { GROUP_ROLE_LABEL } from '@/features/console';
import { formatRs } from '@/lib/format';
import type { MemberRole, PortfolioInfo } from '@/types';

export interface AdminContext {
  id: number;
  portfolio: PortfolioInfo;
  role: MemberRole;
  readOnly: boolean;
  canAdmin: boolean;
  canLead: boolean;
}

export const useAdmin = () => useOutletContext<AdminContext>();

const SECTIONS: { to: string; label: string; adminOnly?: boolean }[] = [
  { to: '', label: 'Dashboard' },
  { to: 'members', label: 'Members' },
  { to: 'deposits', label: 'Deposits' },
  { to: 'tracker', label: 'Contributions' },
  { to: 'holdings', label: 'Holdings' },
  { to: 'transactions', label: 'Transactions' },
  { to: 'cash', label: 'Cash', adminOnly: true },
  { to: 'exits', label: 'Exits', adminOnly: true },
  { to: 'reports', label: 'Reports' },
  { to: 'settings', label: 'Settings' },
  { to: 'audit', label: 'Audit log', adminOnly: true },
];

export function AdminLayout() {
  const id = Number(useParams().portfolioId);
  const me = useMe().data!;
  const dash = useDashboard(id);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const runs = me.memberships.filter((m) => m.role !== 'MEMBER');

  if (dash.isPending) return <Skeleton className="h-40" />;
  if (dash.error) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <ErrorState error={dash.error} onRetry={() => void dash.refetch()} />
        <p className="text-center text-sm"><Link to="/groups" className="text-accent underline">Back to groups</Link></p>
      </div>
    );
  }
  const d = dash.data;
  const { portfolio, role, readOnly } = d;
  const ctx: AdminContext = { id, portfolio, role, readOnly, canAdmin: role === 'ADMIN' && !readOnly && portfolio.status === 'ACTIVE', canLead: !readOnly && portfolio.status === 'ACTIVE' };
  const base = `/portfolios/${id}`;
  const tabs: NavTabItem[] = SECTIONS.filter((s) => role === 'ADMIN' || !s.adminOnly).map((s) => ({
    to: s.to ? `${base}/${s.to}` : base,
    end: !s.to,
    label: s.label,
    count: s.to === 'deposits' ? d.pendingDeposits : s.to === 'exits' ? d.pendingExits : undefined,
    tone: 'warning',
  }));
  const switchTo = (next: string) => navigate(`/portfolios/${next}${pathname.replace(/^\/portfolios\/\d+/, '').split('/').slice(0, 2).join('/')}`);

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <p className="text-xs"><Link to="/groups" className="text-ink-3 hover:text-ink-1">← Groups</Link></p>
          {runs.length > 1 && !readOnly ? (
            <select
              aria-label="Switch group"
              value={id}
              onChange={(e) => switchTo(e.target.value)}
              className="mt-1 max-w-full truncate rounded-md border-0 bg-transparent p-0 pr-6 text-xl font-semibold text-ink-1 focus:ring-1 focus:ring-accent"
            >
              {runs.map((m) => <option key={m.portfolioId} value={m.portfolioId}>{m.portfolioName}</option>)}
            </select>
          ) : (
            <h1 className="mt-1 truncate text-xl font-semibold text-ink-1">{portfolio.name}</h1>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {[portfolio.type.toLowerCase(), readOnly ? 'read-only' : GROUP_ROLE_LABEL[role].toLowerCase(), `${d.memberCount} member${d.memberCount === 1 ? '' : 's'}`, `${formatRs(portfolio.contributionAmount)} due on day ${portfolio.dueDay}`].map((t) => (
              <span key={t} className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-ink-2">{t}</span>
            ))}
            {portfolio.status === 'SUSPENDED' && <StatusBadge status="critical">Suspended</StatusBadge>}
          </div>
        </div>
        {!readOnly && (
          <a href={`${config.memberAppUrl}/app/portfolios/${id}`} className="inline-flex h-8 items-center rounded-md border border-line px-2.5 text-xs font-medium text-ink-1 hover:bg-surface-2">
            Member view ↗
          </a>
        )}
      </Card>

      {readOnly && <StatusBadge status="warning">Read-only: you aren't in this group.</StatusBadge>}
      {portfolio.status === 'SUSPENDED' && (
        <p className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-ink-1">Suspended by the platform. Read-only until reactivated.</p>
      )}

      <div>
        <NavTabs label="Group sections" items={tabs} />
        <div className="pt-4">
          <Outlet context={ctx} />
        </div>
      </div>
    </div>
  );
}
