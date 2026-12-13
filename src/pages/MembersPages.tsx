import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { DataTable, CellMain } from '@/components/ui/DataTable';
import { Button, Field, FormError, Input, Notice, Select } from '@/components/ui/Form';
import { ContributionBadge, DepositBadge, ExitBadge, PageHeader, PnL, Q, StatTile } from '@/components/ui/kit';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { screenshotUrl, useAdminAction, useAdminMembers, useMemberDetail } from '@/features/api';
import { GROUP_ROLE_LABEL, PERM, useCan, useSetGroupRole } from '@/features/console';
import { formatDateNpt, formatInstantNpt, formatMonth, formatPercent, formatRs, formatUnits } from '@/lib/format';
import type { MemberRole } from '@/types';
import { useAdmin } from './AdminLayout';

const ROLES: MemberRole[] = ['ADMIN', 'LEADER', 'MEMBER'];

export function MembersPage() {
  const { id, canAdmin, portfolio } = useAdmin();
  const can = useCan();
  const canSetRoles = can(PERM.GROUPS_ASSIGN_ROLES) && portfolio.status === 'ACTIVE';
  const q = useAdminMembers(id);
  const act = useAdminAction(id);
  const setRole = useSetGroupRole(id);
  const [invite, setInvite] = useState({ email: '', role: 'MEMBER' as MemberRole });
  const [showPast, setShowPast] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const sendInvite = (e: FormEvent) => {
    e.preventDefault();
    setSent(null);
    act.mutate({ method: 'POST', path: '/invitations', body: invite }, { onSuccess: () => { setSent(`Invitation emailed to ${invite.email}.`); setInvite({ email: '', role: 'MEMBER' }); } });
  };
  const resend = (invitationId: number, email: string) => {
    setSent(null);
    act.mutate({ method: 'POST', path: `/invitations/${invitationId}/resend` }, { onSuccess: () => setSent(`Invitation email sent again to ${email}.`) });
  };

  return (
    <div className="space-y-4">
      {canAdmin && portfolio.type !== 'SOLO' && (
        <Card>
          <CardHeader title={canSetRoles ? 'Invite someone' : 'Invite an investor'} />
          <form onSubmit={sendInvite} className="flex flex-wrap items-end gap-3 p-4">
            <Field label="Email" className="min-w-56 flex-1">
              <Input type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} required />
            </Field>
            {canSetRoles && (
              <Field label="Role in this group">
                <Select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as MemberRole })}>
                  {ROLES.map((r) => <option key={r} value={r}>{GROUP_ROLE_LABEL[r]}</option>)}
                </Select>
              </Field>
            )}
            <Button type="submit" busy={act.isPending}>Send invitation</Button>
          </form>
        </Card>
      )}
      {sent && <Notice>{sent}</Notice>}
      <FormError error={act.error ?? setRole.error} />
      <Q q={q}>
        {(d) => {
          const members = d.members.filter((m) => showPast || m.status === 'ACTIVE');
          return (
            <>
              <Card>
                <CardHeader
                  title={`${d.members.filter((m) => m.status === 'ACTIVE').length} active members`}
                  actions={
                    <label className="flex items-center gap-2 text-xs text-ink-2">
                      <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} /> Show former members
                    </label>
                  }
                />
                <DataTable
                  label="Members"
                  rows={members}
                  rowKey={(m) => m.membershipId}
                  rowClassName={(m) => (m.status !== 'ACTIVE' ? 'opacity-60' : undefined)}
                  empty="No members yet"
                  columns={[
                    {
                      key: 'member',
                      header: 'Member',
                      cell: (m) => <CellMain sub={`${m.email}${m.phone ? ` · ${m.phone}` : ''}`}><Link to={String(m.membershipId)} className="hover:underline">{m.name}</Link></CellMain>,
                    },
                    {
                      key: 'role',
                      header: 'Role',
                      cell: (m) =>
                        canSetRoles && m.status === 'ACTIVE' ? (
                          <Select aria-label={`Role of ${m.name}`} value={m.role} className="w-28 py-1" disabled={setRole.isPending} onChange={(e) => setRole.mutate({ membershipId: m.membershipId, role: e.target.value as MemberRole })}>
                            {ROLES.map((r) => <option key={r} value={r}>{GROUP_ROLE_LABEL[r]}</option>)}
                          </Select>
                        ) : m.status === 'ACTIVE' ? GROUP_ROLE_LABEL[m.role] : m.status.toLowerCase(),
                    },
                    { key: 'contributed', header: 'Contributed', numeric: true, cell: (m) => formatRs(m.contributed) },
                    { key: 'units', header: 'Units', numeric: true, cell: (m) => formatUnits(m.units) },
                    { key: 'share', header: 'Share', numeric: true, cell: (m) => `${m.ownershipPercent.toFixed(2)}%` },
                    { key: 'value', header: 'Value', numeric: true, cell: (m) => formatRs(m.currentValue) },
                    { key: 'returns', header: 'Returns', numeric: true, cell: (m) => <PnL value={m.returns} percent={m.returnsPercent} /> },
                    {
                      key: 'payments',
                      header: 'Payments',
                      cell: (m) =>
                        m.status !== 'ACTIVE' ? '—' : m.lateMonths > 0 ? <StatusBadge status="critical">{m.lateMonths} late · {formatRs(m.outstanding)}</StatusBadge> : m.outstanding > 0 ? <StatusBadge status="warning">{formatRs(m.outstanding)} due</StatusBadge> : <StatusBadge status="good">Up to date</StatusBadge>,
                    },
                    {
                      key: 'actions',
                      actions: true,
                      hidden: !canAdmin,
                      cell: (m) =>
                        m.status === 'ACTIVE' && (
                          <Button variant="ghost" onClick={() => window.confirm(`Remove ${m.name}? Members holding units must exit (be paid out) instead.`) && act.mutate({ method: 'DELETE', path: `/members/${m.membershipId}` })}>
                            Remove
                          </Button>
                        ),
                    },
                  ]}
                />
              </Card>
              {d.invitations.length > 0 && (
                <Card>
                  <CardHeader title="Pending invitations" />
                  <ul className="divide-y divide-line">
                    {d.invitations.map((i) => (
                      <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span>{i.email} <span className="text-xs text-ink-3">· {GROUP_ROLE_LABEL[i.role]} · sent {formatDateNpt(i.createdAt)}</span></span>
                        {canAdmin && (
                          <span className="flex gap-1">
                            <Button variant="ghost" onClick={() => resend(i.id, i.email)}>Resend email</Button>
                            <Button variant="ghost" onClick={() => act.mutate({ method: 'DELETE', path: `/invitations/${i.id}` })}>Revoke</Button>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </>
          );
        }}
      </Q>
    </div>
  );
}

export function MemberDetailPage() {
  const { id } = useAdmin();
  const membershipId = Number(useParams().membershipId);
  const q = useMemberDetail(id, membershipId);
  return (
    <div className="space-y-4">
      <Link to=".." relative="path" className="text-sm text-accent underline">← All members</Link>
      <Q q={q}>
        {(m) => (
          <>
            <PageHeader title={m.name} subtitle={`${m.email}${m.phone ? ` · ${m.phone}` : ''} · ${GROUP_ROLE_LABEL[m.role].toLowerCase()} · joined ${formatDateNpt(m.joinedAt)}${m.status !== 'ACTIVE' ? ` · ${m.status.toLowerCase()}` : ''}`} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <StatTile label="Contributed" value={formatRs(m.numbers.contributed)} />
              <StatTile label="Units" value={formatUnits(m.numbers.units)} />
              <StatTile label="Ownership" value={`${m.numbers.ownershipPercent.toFixed(2)}%`} />
              <StatTile label="Share value" value={formatRs(m.numbers.currentValue)} />
              <StatTile label="Returns" value={<PnL value={m.numbers.returns} />} sub={formatPercent(m.numbers.returnsPercent)} />
            </div>
            <Card>
              <CardHeader title="Contribution calendar" />
              <ul className="flex flex-wrap gap-2 p-4">
                {[...m.contributions].reverse().map((c) => (
                  <li key={c.period} className="rounded-md border border-line px-2.5 py-1.5 text-xs">
                    <p className="font-medium text-ink-1">{formatMonth(c.period)}</p>
                    <div className="mt-1"><ContributionBadge status={c.status} /></div>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Payment history" />
              <DataTable
                label="Payment history"
                rows={m.deposits}
                rowKey={(d) => d.id}
                empty="No payments yet"
                columns={[
                  { key: 'submitted', header: 'Submitted', meta: true, cell: (d) => formatInstantNpt(d.submittedAt) },
                  { key: 'for', header: 'For', cell: (d) => formatMonth(d.period) },
                  { key: 'amount', header: 'Amount', numeric: true, cell: (d) => formatRs(d.amount) },
                  { key: 'method', header: 'Method', meta: true, cell: (d) => `${d.method.toLowerCase()}${d.reference ? ` · ${d.reference}` : ''}` },
                  { key: 'status', header: 'Status', cell: (d) => <><DepositBadge status={d.status} />{d.rejectionReason && <p className="mt-1 max-w-56 text-xs whitespace-normal text-ink-2">{d.rejectionReason}</p>}</> },
                  { key: 'units', header: 'Units @ NAV', numeric: true, meta: true, cell: (d) => (d.unitsIssued !== null ? `${formatUnits(d.unitsIssued)} @ ${formatUnits(d.navAtApproval)}` : '—') },
                  { key: 'proof', header: 'Proof', meta: true, cell: (d) => (d.hasScreenshot ? <a href={screenshotUrl(id, d.id)} target="_blank" rel="noreferrer" className="text-accent underline">Screenshot</a> : '—') },
                ]}
              />
            </Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Unit ledger" />
                <DataTable
                  label="Unit ledger"
                  rows={m.unitEntries}
                  rowKey={(u) => u.id}
                  empty="No unit entries yet"
                  columns={[
                    { key: 'date', header: 'Date', meta: true, cell: (u) => formatDateNpt(u.createdAt) },
                    { key: 'kind', header: 'Kind', cell: (u) => (u.kind === 'ISSUE' ? 'Issued' : 'Redeemed') },
                    { key: 'units', header: 'Units', numeric: true, cell: (u) => formatUnits(u.units) },
                    { key: 'nav', header: 'NAV', numeric: true, cell: (u) => formatUnits(u.nav) },
                    { key: 'amount', header: 'Amount', numeric: true, cell: (u) => formatRs(u.amount) },
                  ]}
                />
              </Card>
              <Card>
                <CardHeader title="Exit requests" />
                {m.exits.length === 0 ? <p className="px-4 py-4 text-sm text-ink-3">None.</p> : (
                  <ul className="divide-y divide-line">
                    {m.exits.map((e) => (
                      <li key={e.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                        <span>{formatDateNpt(e.requestedAt)} {e.payoutAmount !== null && `· ${formatRs(e.payoutAmount)}`}</span>
                        <ExitBadge status={e.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </>
        )}
      </Q>
    </div>
  );
}
