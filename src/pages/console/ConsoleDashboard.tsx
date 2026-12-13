import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader, Q, StatTile, Table } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { Tabs } from '@/components/ui/Tabs';
import { PERM, useCan, useConsoleStats } from '@/features/console';
import { formatInstantNpt, formatRs } from '@/lib/format';
import { ApproveButtons } from './UsersPage';
import { MailCard } from './MailCard';
import { RoleChip } from './shared';

export function ConsoleDashboard() {
  const can = useCan();
  const q = useConsoleStats(can(PERM.DASHBOARD_VIEW));
  const [tab, setTab] = useState<'overview' | 'activity' | 'email'>('overview');
  if (!can(PERM.DASHBOARD_VIEW)) return <Navigate to="/groups" replace />;

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" />
      <Q q={q} height="h-96">
        {(s) => (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile label="Waiting for approval" value={s.users.pending} tone={s.users.pending > 0 ? 'warning' : undefined} sub={can(PERM.USERS_VIEW) ? <Link to="/users?status=PENDING" className="text-accent underline">Review</Link> : undefined} />
              <StatTile label="Active users" value={s.users.active} sub={`${s.users.new30d} signed up in 30 days`} />
              <StatTile label="Groups" value={s.groups.total} sub={`${s.groups.memberships} memberships · ${s.groups.pendingInvitations} open invites`} />
              <StatTile label="Money under management" value={formatRs(s.aum)} />
            </div>

            <Tabs
              label="Dashboard sections"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'overview', label: 'Overview', count: s.users.pending, tone: 'warning' },
                ...(can(PERM.AUDIT_VIEW) ? [{ value: 'activity' as const, label: 'Recent activity' }] : []),
                ...(can(PERM.ROLES_MANAGE) ? [{ value: 'email' as const, label: 'Email' }] : []),
              ]}
            >
              {tab === 'overview' && (
                <div className="grid gap-5 lg:grid-cols-3">
                  <Card className="lg:col-span-2">
                    <CardHeader title="Sign-ups waiting for approval" actions={can(PERM.USERS_VIEW) ? <Link to="/users?status=PENDING" className="text-xs text-accent underline">See all</Link> : undefined} />
                    {s.pendingUsers.length === 0 ? (
                      <EmptyState title="Nobody is waiting" />
                    ) : (
                      <Table>
                        <thead><tr><th>Name</th><th>Contact</th><th>Signed up</th><th /></tr></thead>
                        <tbody>
                          {s.pendingUsers.map((u) => (
                            <tr key={u.id}>
                              <td>{can(PERM.USERS_VIEW) ? <Link to={`/users/${u.id}`} className="font-medium text-ink-1 hover:underline">{u.name}</Link> : <span className="font-medium text-ink-1">{u.name}</span>}</td>
                              <td className="text-xs text-ink-2">{u.email}<br />{u.phone ?? '—'}</td>
                              <td className="text-xs whitespace-nowrap text-ink-2">{formatInstantNpt(u.createdAt)}</td>
                              <td className="text-right">{can(PERM.USERS_APPROVE) && <ApproveButtons user={u} />}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  </Card>

                  <Card>
                    <CardHeader title="Users by role" actions={can(PERM.ROLES_VIEW) ? <Link to="/roles" className="text-xs text-accent underline">Manage</Link> : undefined} />
                    <ul className="divide-y divide-line">
                      {s.roles.map((r) => (
                        <li key={r.id} className="flex items-center justify-between px-4 py-2 text-sm">
                          {can(PERM.USERS_VIEW) ? <Link to={`/users?roleId=${r.id}`} className="hover:underline"><RoleChip role={r} /></Link> : <RoleChip role={r} />}
                          <span className="tabular text-ink-1">{r.users}</span>
                        </li>
                      ))}
                      {s.users.suspended > 0 && <li className="flex justify-between px-4 py-2 text-sm text-ink-2"><span>Suspended</span><span className="tabular">{s.users.suspended}</span></li>}
                      {s.users.rejected > 0 && <li className="flex justify-between px-4 py-2 text-sm text-ink-2"><span>Rejected sign-ups</span><span className="tabular">{s.users.rejected}</span></li>}
                    </ul>
                  </Card>
                </div>
              )}
              {tab === 'email' && <MailCard />}
              {tab === 'activity' && (
                <Card>
                  <CardHeader title="Latest 10" actions={<Link to="/audit" className="text-xs text-accent underline">Full audit log</Link>} />
                  <ul className="divide-y divide-line">
                    {s.recentActivity.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-baseline gap-x-3 px-4 py-2 text-sm">
                        <span className="text-xs whitespace-nowrap text-ink-3">{formatInstantNpt(a.createdAt)}</span>
                        <span className="text-ink-2">{a.actorName ?? 'system'}</span>
                        <span className="min-w-0 flex-1 text-ink-1">{a.summary}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </Tabs>
          </>
        )}
      </Q>
    </div>
  );
}
