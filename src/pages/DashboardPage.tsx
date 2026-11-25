import { Link } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageHeader, PnL, Q, StatTile } from '@/components/ui/kit';
import { useDashboard } from '@/features/api';
import { formatInstantNpt, formatMonth, formatPercent, formatRs, formatUnits } from '@/lib/format';
import { useAdmin } from './AdminLayout';

export function DashboardPage() {
  const { id, role } = useAdmin();
  const q = useDashboard(id);
  return (
    <Q q={q}>
      {(d) => (
        <div className="space-y-5">
          <PageHeader title="Dashboard" subtitle={`${d.memberCount} active member${d.memberCount === 1 ? '' : 's'} · contributions Rs ${d.portfolio.contributionAmount.toLocaleString('en-IN')} due on day ${d.portfolio.dueDay}`} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatTile label="Total invested" value={formatRs(d.totals.invested)} />
            <StatTile label="Current value" value={formatRs(d.totals.currentValue)} />
            <StatTile label="Profit / loss" value={<PnL value={d.totals.profit} />} sub={formatPercent(d.totals.profitPercent)} />
            <StatTile label="Cash" value={formatRs(d.totals.cash)} tone={d.totals.cash < 0 ? 'critical' : undefined} sub={d.totals.cash < 0 ? 'Negative: record deposits or reconcile' : undefined} />
            <StatTile label="NAV per unit" value={formatUnits(d.totals.navPerUnit)} sub={`${formatUnits(d.totals.totalUnits)} units`} />
            <StatTile label="Pending approvals" value={d.pendingDeposits + d.pendingExits} tone={d.pendingDeposits + d.pendingExits > 0 ? 'warning' : undefined} sub={`${d.pendingDeposits} deposits · ${d.pendingExits} exits`} />
          </div>
          {d.totals.problems.length > 0 && (
            <p role="alert" className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-ink-1">
              The transaction history has problems: {d.totals.problems.map((p) => `#${p.txId}: ${p.message}`).join('; ')}
            </p>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Late payers" actions={<Link to="tracker" className="text-xs text-accent underline">Open tracker</Link>} />
              {d.latePayers.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-ink-2">Nobody is late. ✓</p>
              ) : (
                <ul className="divide-y divide-line">
                  {d.latePayers.map((p) => (
                    <li key={p.membershipId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <Link to={`members/${p.membershipId}`} className="font-medium text-ink-1 hover:underline">{p.name}</Link>
                      <span className="text-right">
                        <span className="tabular block text-ink-1">{formatRs(p.outstanding)}</span>
                        <span className="text-xs text-ink-3">{p.lateMonths.map(formatMonth).join(', ')}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <CardHeader title="Recent activity" actions={role === 'ADMIN' ? <Link to="audit" className="text-xs text-accent underline">Audit log</Link> : undefined} />
              <ul className="divide-y divide-line">
                {d.recentActivity.map((a) => (
                  <li key={a.id} className="px-4 py-2.5 text-sm">
                    <p className="text-ink-1">{a.summary}</p>
                    <p className="text-[11px] text-ink-3">{a.actorName ?? 'system'} · {formatInstantNpt(a.createdAt)}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatTile label="Holdings value" value={formatRs(d.totals.marketValue)} />
            <StatTile label="Realized gains" value={<PnL value={d.totals.realized} />} />
            <StatTile label="Dividend income" value={formatRs(d.totals.income)} />
            <StatTile label="Fees & withdrawals" value={formatRs(d.totals.expenses)} />
          </div>
        </div>
      )}
    </Q>
  );
}
