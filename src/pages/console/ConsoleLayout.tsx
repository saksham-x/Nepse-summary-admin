import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/Form';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { config } from '@/config';
import { useLogout, useMe } from '@/features/api';
import { PERM, useCan, useUserCounts } from '@/features/console';
import { cn } from '@/lib/cn';
import { useTheme, type ThemePreference } from '@/lib/theme';
import type { UserStatus } from '@/types';

const USER_FILTERS: { status: UserStatus | ''; label: string }[] = [
  { status: '', label: 'All' },
  { status: 'PENDING', label: 'Pending' },
  { status: 'ACTIVE', label: 'Active' },
  { status: 'SUSPENDED', label: 'Suspended' },
  { status: 'REJECTED', label: 'Rejected' },
];

const NAV: { to: string; label: string; perm?: string; badge?: 'pending' }[] = [
  { to: '/', label: 'Dashboard', perm: PERM.DASHBOARD_VIEW },
  { to: '/users', label: 'Users', perm: PERM.USERS_VIEW, badge: 'pending' },
  { to: '/roles', label: 'Roles & permissions', perm: PERM.ROLES_VIEW },
  { to: '/groups', label: 'Groups' },
  { to: '/audit', label: 'Audit log', perm: PERM.AUDIT_VIEW },
];

export function ConsoleLayout() {
  const me = useMe().data;
  const can = useCan();
  const logout = useLogout();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [navOpen, setNavOpen] = useState(false);
  const counts = useUserCounts(can(PERM.USERS_VIEW)).data ?? {};
  const pending = counts.PENDING ?? 0;
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const nav = NAV.filter((n) => !n.perm || can(n.perm));
  const location = useLocation();
  const inGroup = location.pathname.startsWith('/portfolios/');
  const inUsers = location.pathname === '/users' || location.pathname.startsWith('/users/');
  const userStatus = location.pathname === '/users' ? new URLSearchParams(location.search).get('status') ?? '' : null;
  const [usersOpen, setUsersOpen] = useState(inUsers);
  useEffect(() => {
    if (inUsers) setUsersOpen(true);
  }, [inUsers]);
  const item = (active: boolean) => cn('flex items-center justify-between rounded-md px-3 py-1.5 text-sm', active ? 'bg-surface-2 font-medium text-ink-1' : 'text-ink-2 hover:bg-surface-2 hover:text-ink-1');

  return (
    <div className="min-h-dvh bg-surface-0 md:flex">
      <aside className="flex flex-col border-b border-line bg-surface-1 md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex items-center gap-2 px-4 py-3">
          <img src="/favicon.svg" alt="" className="size-6" />
          <div className="min-w-0 flex-1">
            <Link to="/" className="block truncate text-sm font-semibold text-ink-1">Mero Investment</Link>
            <p className="truncate text-[11px] text-ink-3">{me?.role?.name ?? 'No role'} · {me?.name}</p>
          </div>
          <button type="button" className="rounded border border-line px-2 py-1 text-xs text-ink-2 md:hidden" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>Menu</button>
        </div>
        <nav aria-label="Console sections" className={cn('flex-1 overflow-y-auto px-2 pb-3 md:block', navOpen ? 'block' : 'hidden')}>
          <ul className="space-y-0.5">
            {nav.map((n) =>
              n.to === '/users' ? (
                <li key={n.to}>
                  <button
                    type="button"
                    aria-expanded={usersOpen}
                    aria-controls="nav-users"
                    onClick={() => setUsersOpen((o) => !o)}
                    className={cn(item(inUsers && !usersOpen), 'w-full text-left')}
                  >
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden className={cn('inline-block text-[10px] text-ink-3 transition-transform', usersOpen && 'rotate-90')}>▶</span>
                      {n.label}
                    </span>
                    {!usersOpen && pending > 0 && <span className="tabular rounded-full bg-warning px-1.5 text-[11px] font-semibold text-black" title={`${pending} sign-up(s) waiting for approval`}>{pending}</span>}
                  </button>
                  {usersOpen && (
                    <ul id="nav-users" className="mt-0.5 ml-4 space-y-0.5 border-l border-line pl-2">
                      {USER_FILTERS.map((f) => {
                        const n = f.status ? (counts[f.status] ?? 0) : total;
                        return (
                          <li key={f.label}>
                            <Link
                              to={f.status ? `/users?status=${f.status}` : '/users'}
                              aria-current={userStatus === f.status ? 'page' : undefined}
                              onClick={() => setNavOpen(false)}
                              className={item(userStatus === f.status)}
                            >
                              {f.label}
                              {f.status === 'PENDING' && n > 0 ? (
                                <span className="tabular rounded-full bg-warning px-1.5 text-[11px] font-semibold text-black">{n}</span>
                              ) : (
                                <span className="tabular text-[11px] text-ink-3">{n}</span>
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              ) : (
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
              ),
            )}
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
            <p className="truncate text-[11px] text-ink-3">{me?.email}</p>
            <Button variant="secondary" className="w-full" busy={logout.isPending} onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/login', { replace: true }) })}>Log out</Button>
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
