import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Notice, Select } from '@/components/ui/Form';
import { ContributionBadge, DepositBadge, ExitBadge, PageHeader, PnL, Q, StatTile, Table } from '@/components/ui/kit';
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
      <PageHeader
        title="Members"
        subtitle="Managers run the group; leaders review deposits, send reminders and update prices; investors put money in and use the member site. The same person can be in several groups, each with its own money and units."
      />
      {canAdmin && portfolio.type !== 'SOLO' && (
        <Card>
          <CardHeader
            title={canSetRoles ? 'Invite someone' : 'Invite an investor'}
            subtitle="They get an email with a link. Someone new signs up with that email and is approved by an admin; then they accept from their member home page. People already in other groups can be invited too."
          />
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
                <Table>
                  <thead>
                    <tr>
                      <th>Member</th><th>Role</th><th className="text-right!">Contributed</th><th className="text-right!">Units</th><th className="text-right!">Share</th><th className="text-right!">Value</th><th className="text-right!">Returns</th><th>Payments</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.membershipId} className={m.status !== 'ACTIVE' ? 'opacity-60' : undefined}>
                        <td>
                          <Link to={String(m.membershipId)} className="font-medium text-ink-1 hover:underline">{m.name}</Link>
                          <p className="text-[11px] text-ink-3">{m.email}{m.phone ? ` · ${m.phone}` : ''}</p>
                        </td>
                        <td>
                          {canSetRoles && m.status === 'ACTIVE' ? (
                            <Select aria-label={`Role of ${m.name}`} value={m.role} className="w-28 py-1" disabled={setRole.isPending} onChange={(e) => setRole.mutate({ membershipId: m.membershipId, role: e.target.value as MemberRole })}>
                              {ROLES.map((r) => <option key={r} value={r}>{GROUP_ROLE_LABEL[r]}</option>)}
                            </Select>
                          ) : (
                            <span className="text-sm">{m.status === 'ACTIVE' ? GROUP_ROLE_LABEL[m.role] : m.status.toLowerCase()}</span>
                          )}
                        </td>
                        <td className="tabular text-right">{formatRs(m.contributed)}</td>
                        <td className="tabular text-right">{formatUnits(m.units)}</td>
                        <td className="tabular text-right">{m.ownershipPercent.toFixed(2)}%</td>
                        <td className="tabular text-right">{formatRs(m.currentValue)}</td>
                        <td className="text-right"><PnL value={m.returns} percent={m.returnsPercent} /></td>
                        <td>{m.status !== 'ACTIVE' ? '—' : m.lateMonths > 0 ? <StatusBadge status="critical">{m.lateMonths} late · {formatRs(m.outstanding)}</StatusBadge> : m.outstanding > 0 ? <StatusBadge status="warning">{formatRs(m.outstanding)} due</StatusBadge> : <StatusBadge status="good">Up to date</StatusBadge>}</td>
                        <td>
                          {canAdmin && m.status === 'ACTIVE' && (
                            <Button variant="ghost" onClick={() => window.confirm(`Remove ${m.name}? Members holding units must exit (be paid out) instead.`) && act.mutate({ method: 'DELETE', path: `/members/${m.membershipId}` })}>
                              Remove
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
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
              <Table>
                <thead><tr><th>Submitted</th><th>For</th><th className="text-right!">Amount</th><th>Method</th><th>Status</th><th className="text-right!">Units @ NAV</th><th>Proof</th></tr></thead>
                <tbody>
                  {m.deposits.map((d) => (
                    <tr key={d.id}>
                      <td className="text-xs">{formatInstantNpt(d.submittedAt)}</td>
                      <td>{formatMonth(d.period)}</td>
                      <td className="tabular text-right">{formatRs(d.amount)}</td>
                      <td className="text-xs">{d.method.toLowerCase()}{d.reference ? ` · ${d.reference}` : ''}</td>
                      <td><DepositBadge status={d.status} />{d.rejectionReason && <p className="mt-1 max-w-56 text-xs whitespace-normal text-ink-2">{d.rejectionReason}</p>}</td>
                      <td className="tabular text-right text-xs">{d.unitsIssued !== null ? `${formatUnits(d.unitsIssued)} @ ${formatUnits(d.navAtApproval)}` : '—'}</td>
                      <td>{d.hasScreenshot ? <a href={screenshotUrl(id, d.id)} target="_blank" rel="noreferrer" className="text-xs text-accent underline">Screenshot</a> : <span className="text-xs text-ink-3">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Unit ledger" />
                <Table>
                  <thead><tr><th>Date</th><th>Kind</th><th className="text-right!">Units</th><th className="text-right!">NAV</th><th className="text-right!">Amount</th></tr></thead>
                  <tbody>
                    {m.unitEntries.map((u) => (
                      <tr key={u.id}>
                        <td className="text-xs">{formatDateNpt(u.createdAt)}</td>
                        <td>{u.kind === 'ISSUE' ? 'Issued' : 'Redeemed'}</td>
                        <td className="tabular text-right">{formatUnits(u.units)}</td>
                        <td className="tabular text-right">{formatUnits(u.nav)}</td>
                        <td className="tabular text-right">{formatRs(u.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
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
