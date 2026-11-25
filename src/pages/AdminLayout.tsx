import { useState } from 'react';
import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router';
import { Button } from '@/components/ui/Form';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Spinner';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ErrorState } from '@/components/ui/States';
import { config } from '@/config';
import { useDashboard, useLogout, useMe } from '@/features/api';
import { cn } from '@/lib/cn';
import { useTheme, type ThemePreference } from '@/lib/theme';
import type { MemberRole, PortfolioInfo } from '@/types';

export interface AdminContext {
  id: number;
  portfolio: PortfolioInfo;
  role: MemberRole;
  readOnly: boolean;
  /** True when the current user may change this part (admin, not support view). */
  canAdmin: boolean;
  /** Leaders may review deposits, send reminders and update prices. */
  canLead: boolean;
}

export const useAdmin = () => useOutletContext<AdminContext>();

const NAV: { to: string; label: string; adminOnly?: boolean }[] = [
  { to: '', label: 'Dashboard' },
  { to: 'members', label: 'Members' },
  { to: 'deposits', label: 'Deposits' },
  { to: 'tracker', label: 'Contribution tracker' },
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
  const logout = useLogout();
  const { theme, setTheme } = useTheme();
  const [navOpen, setNavOpen] = useState(false);

  if (dash.isPending) return <Skeleton className="m-6 h-96" />;
  if (dash.error) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <ErrorState error={dash.error} onRetry={() => void dash.refetch()} />
        <p className="text-center text-sm"><Link to="/" className="text-accent underline">Back to your portfolios</Link></p>
      </div>
    );
  }
  const { portfolio, role, readOnly } = dash.data;
  const ctx: AdminContext = { id, portfolio, role, readOnly, canAdmin: role === 'ADMIN' && !readOnly && portfolio.status === 'ACTIVE', canLead: !readOnly && portfolio.status === 'ACTIVE' };
  const nav = NAV.filter((n) => role === 'ADMIN' || !n.adminOnly);

  return (
    <div className="min-h-dvh bg-surface-0 md:flex">
      <aside className={cn('border-b border-line bg-surface-1 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-r md:border-b-0', 'flex flex-col')}>
        <div className="flex items-center gap-2 px-4 py-3">
          <img src="/favicon.svg" alt="" className="size-6" />
          <div className="min-w-0 flex-1">
            <Link to="/" className="block truncate text-sm font-semibold text-ink-1 hover:underline" title="Switch portfolio">{portfolio.name}</Link>
            <p className="text-[11px] text-ink-3">{portfolio.type.toLowerCase()} · {readOnly ? 'support view' : role.toLowerCase()}</p>
          </div>
          <button type="button" className="rounded border border-line px-2 py-1 text-xs text-ink-2 md:hidden" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>Menu</button>
        </div>
        <nav aria-label="Admin sections" className={cn('flex-1 overflow-y-auto px-2 pb-3 md:block', navOpen ? 'block' : 'hidden')}>
          <ul className="space-y-0.5">
            {nav.map((n) => (
              <li key={n.to}>
                <NavLink
                  end={n.to === ''}
                  to={n.to}
                  onClick={() => setNavOpen(false)}
                  className={({ isActive }) => cn('flex items-center justify-between rounded-md px-3 py-1.5 text-sm', isActive ? 'bg-surface-2 font-medium text-ink-1' : 'text-ink-2 hover:bg-surface-2 hover:text-ink-1')}
                >
                  {n.label}
                  {n.to === 'deposits' && dash.data.pendingDeposits > 0 && <span className="tabular rounded-full bg-warning px-1.5 text-[11px] font-semibold text-black">{dash.data.pendingDeposits}</span>}
                  {n.to === 'exits' && dash.data.pendingExits > 0 && <span className="tabular rounded-full bg-warning px-1.5 text-[11px] font-semibold text-black">{dash.data.pendingExits}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-line px-2 pt-3">
            <a href={`${config.memberAppUrl}/app/portfolios/${id}`} className="block text-xs text-accent underline">Open member view ↗</a>
            <SegmentedControl<ThemePreference>
              label="Theme"
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'system', label: 'Auto' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
            <p className="truncate text-[11px] text-ink-3">{me.email}</p>
            <Button variant="secondary" className="w-full" onClick={() => logout.mutate()}>Log out</Button>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-5 md:px-6">
        {readOnly && (
          <div className="mb-4"><StatusBadge status="warning">Support view: read-only. You can look at everything but change nothing.</StatusBadge></div>
        )}
        {portfolio.status === 'SUSPENDED' && (
          <p className="mb-4 rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-ink-1">This portfolio is suspended by the platform. It is read-only until reactivated.</p>
        )}
        {role === 'LEADER' && !readOnly && (
          <p className="mb-4 text-xs text-ink-3">As a leader you can review deposits, record cash deposits, send reminders and update prices. Other changes need the admin.</p>
        )}
        <Outlet context={ctx} />
      </main>
    </div>
  );
}
