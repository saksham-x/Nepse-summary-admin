import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Button } from '@/components/ui/Form';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { config } from '@/config';
import { useLogout, useMe } from '@/features/api';
import { PERM, useCan, useConsoleStats } from '@/features/console';
import { cn } from '@/lib/cn';
import { useTheme, type ThemePreference } from '@/lib/theme';

const NAV: { to: string; label: string; perm?: string; badge?: 'pending' }[] = [
  { to: '/', label: 'Dashboard', perm: PERM.DASHBOARD_VIEW },
  { to: '/users', label: 'Users', perm: PERM.USERS_VIEW, badge: 'pending' },
  { to: '/roles', label: 'Roles & permissions', perm: PERM.ROLES_VIEW },
  { to: '/groups', label: 'Groups' },
  { to: '/audit', label: 'Audit log', perm: PERM.AUDIT_VIEW },
];

export function ConsoleLayout() {
  const me = useMe().data!;
  const can = useCan();
  const logout = useLogout();
  const { theme, setTheme } = useTheme();
  const [navOpen, setNavOpen] = useState(false);
  const stats = useConsoleStats(can(PERM.DASHBOARD_VIEW));
  const pending = stats.data?.users.pending ?? 0;
  const nav = NAV.filter((n) => !n.perm || can(n.perm));
  const inGroup = useLocation().pathname.startsWith('/portfolios/');

  return (
    <div className="min-h-dvh bg-surface-0 md:flex">
      <aside className="flex flex-col border-b border-line bg-surface-1 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex items-center gap-2 px-4 py-3">
          <img src="/favicon.svg" alt="" className="size-6" />
          <div className="min-w-0 flex-1">
            <Link to="/" className="block truncate text-sm font-semibold text-ink-1">Admin portal</Link>
            <p className="truncate text-[11px] text-ink-3">{me.role?.name ?? 'No role'} · {me.name}</p>
          </div>
          <button type="button" className="rounded border border-line px-2 py-1 text-xs text-ink-2 md:hidden" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>Menu</button>
        </div>
        <nav aria-label="Console sections" className={cn('flex-1 overflow-y-auto px-2 pb-3 md:block', navOpen ? 'block' : 'hidden')}>
          <ul className="space-y-0.5">
            {nav.map((n) => (
              <li key={n.to}>
                <NavLink
                  end={n.to === '/'}
                  to={n.to}
                  onClick={() => setNavOpen(false)}
                  className={({ isActive }) => cn('flex items-center justify-between rounded-md px-3 py-1.5 text-sm', isActive || (inGroup && n.to === '/groups') ? 'bg-surface-2 font-medium text-ink-1' : 'text-ink-2 hover:bg-surface-2 hover:text-ink-1')}
                >
                  {n.label}
                  {n.badge === 'pending' && pending > 0 && (
                    <span className="tabular rounded-full bg-warning px-1.5 text-[11px] font-semibold text-black" title={`${pending} sign-up(s) waiting for approval`}>{pending}</span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-line px-2 pt-3">
            <a href={`${config.memberAppUrl}/app`} className="block text-xs text-accent underline">Open member site ↗</a>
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
      <main className="min-w-0 flex-1 px-4 py-5 md:px-8">
        <div className="mx-auto max-w-7xl">
        <Outlet />
        </div>
      </main>
    </div>
  );
}
