import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Select } from '@/components/ui/Form';
import { PageHeader, Q, Table } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { config } from '@/config';
import { useCreatePortfolio, useMe } from '@/features/api';
import { GROUP_ROLE_LABEL, PERM, useAllGroups, useCan, useMyGroups } from '@/features/console';
import type { MyGroup } from '@/types';
import { formatDateNpt, formatRs } from '@/lib/format';

const TYPES = [
  { value: 'GROUP', label: 'Group', hint: 'People pool money every month and share the returns by units. You invite them by email.' },
  { value: 'MANAGED', label: 'Managed', hint: 'You invest on behalf of people who contribute but don’t trade.' },
  { value: 'SOLO', label: 'Solo', hint: 'Track your own investments. Only you are a member.' },
];

function CreateGroup() {
  const create = useCreatePortfolio();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', type: 'GROUP', contributionAmount: '1000', dueDay: '10', initialUnitPrice: '10' });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { name: form.name, type: form.type, contributionAmount: Number(form.contributionAmount), dueDay: Number(form.dueDay), initialUnitPrice: Number(form.initialUnitPrice) },
      { onSuccess: (p) => navigate(`/portfolios/${p.id}/members`) },
    );
  };
  return (
    <Card>
      <CardHeader title="Create a group" subtitle="You become its manager. Next you invite people by email; they join once they accept. Everything can be changed later in the group's Settings." />
      <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={120} placeholder="e.g. Friends Investment Club" />
        </Field>
        <Field label="Type" hint={TYPES.find((t) => t.value === form.type)?.hint} className="sm:col-span-2">
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
        </Field>
        <Field label="Monthly contribution per person (Rs)">
          <Input type="number" min="0" step="1" value={form.contributionAmount} onChange={(e) => setForm({ ...form, contributionAmount: e.target.value })} />
        </Field>
        <Field label="Due day of month (1–28)">
          <Input type="number" min="1" max="28" value={form.dueDay} onChange={(e) => setForm({ ...form, dueDay: e.target.value })} />
        </Field>
        <Field label="Starting unit price (Rs)" hint="Price per unit before anyone puts money in. 10 is common.">
          <Input type="number" min="0.01" step="0.01" value={form.initialUnitPrice} onChange={(e) => setForm({ ...form, initialUnitPrice: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <FormError error={create.error} />
          <Button type="submit" className="mt-2" busy={create.isPending}>Create group</Button>
        </div>
      </form>
    </Card>
  );
}

function AllGroups() {
  const [search, setSearch] = useState('');
  const q = useAllGroups(search);
  return (
    <Card>
      <CardHeader
        title="All groups"
        subtitle="Every group on the platform. Opening one you aren't in shows it read-only."
        actions={<Input type="search" aria-label="Search groups" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="w-48" />}
      />
      <Q q={q}>
        {(rows) =>
          rows.length === 0 ? <EmptyState title="No groups yet" /> : (
            <Table>
              <thead><tr><th>Group</th><th>Manager</th><th>Members</th><th>Monthly</th><th>Value</th><th>Created</th></tr></thead>
              <tbody>
                {rows.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <Link to={`/portfolios/${g.id}`} className="font-medium text-ink-1 hover:underline">{g.name}</Link>{' '}
                      <span className="text-xs text-ink-3">{g.type.toLowerCase()}</span>
                      {g.status === 'SUSPENDED' && <> <StatusBadge status="critical">Suspended</StatusBadge></>}
                    </td>
                    <td className="text-xs text-ink-2">{g.managers.map((m) => m.name).join(', ') || '—'}</td>
                    <td className="tabular text-sm">{g.members}{g.pendingInvitations > 0 && <span className="text-xs text-ink-3"> +{g.pendingInvitations} invited</span>}</td>
                    <td className="tabular text-sm">{formatRs(g.contributionAmount)}</td>
                    <td className="tabular text-sm">{formatRs(g.value)}</td>
                    <td className="text-xs">{formatDateNpt(g.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        }
      </Q>
    </Card>
  );
}

function RunCard({ g }: { g: MyGroup }) {
  const todo = [
    g.pendingDeposits > 0 && { to: 'deposits', label: `${g.pendingDeposits} deposit${g.pendingDeposits === 1 ? '' : 's'} to review` },
    g.pendingExits > 0 && { to: 'exits', label: `${g.pendingExits} exit request${g.pendingExits === 1 ? '' : 's'}` },
  ].filter(Boolean) as { to: string; label: string }[];
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/portfolios/${g.portfolioId}`} className="block truncate font-semibold text-ink-1 hover:underline">{g.name}</Link>
          <p className="text-xs text-ink-3">{g.type.toLowerCase()} · you're {GROUP_ROLE_LABEL[g.role].toLowerCase()}</p>
        </div>
        {g.status === 'SUSPENDED' && <StatusBadge status="critical">Suspended</StatusBadge>}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
        <div><dt className="text-[11px] text-ink-3">Members</dt><dd className="tabular text-ink-1">{g.members}{g.pendingInvitations > 0 && <span className="text-xs text-ink-3"> +{g.pendingInvitations}</span>}</dd></div>
        <div><dt className="text-[11px] text-ink-3">Monthly</dt><dd className="tabular text-ink-1">{formatRs(g.contributionAmount)}</dd></div>
        <div><dt className="text-[11px] text-ink-3">Value</dt><dd className="tabular text-ink-1">{formatRs(g.value)}</dd></div>
      </dl>
      {todo.length > 0 && (
        <ul className="mt-3 space-y-1">
          {todo.map((t) => (
            <li key={t.to}><Link to={`/portfolios/${g.portfolioId}/${t.to}`}><StatusBadge status="warning">{t.label}</StatusBadge></Link></li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex gap-3 pt-3 text-sm">
        <Link to={`/portfolios/${g.portfolioId}`} className="text-accent underline">Open</Link>
        {g.role === 'ADMIN' && g.type !== 'SOLO' && g.status === 'ACTIVE' && <Link to={`/portfolios/${g.portfolioId}/members`} className="text-accent underline">Invite investors</Link>}
      </div>
    </Card>
  );
}

export function GroupsPage() {
  const me = useMe().data!;
  const can = useCan();
  const q = useMyGroups();

  return (
    <div className="space-y-5">
      <PageHeader title="Groups" subtitle="A group pools its members' money into one portfolio. Each group keeps its own money, units and members, and one person can be in many." />
      <Q q={q}>
        {(groups) => {
          const runs = groups.filter((g) => g.role !== 'MEMBER');
          const invests = groups.filter((g) => g.role === 'MEMBER');
          return (
            <>
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-ink-1">Groups you run <span className="font-normal text-ink-3">({runs.length})</span></h2>
                {runs.length === 0 ? (
                  <Card>
                    <EmptyState title="You don't run any group yet">
                      {can(PERM.GROUPS_CREATE) ? 'Create one below.' : `Your role (${me.role?.name ?? 'none'}) can't create groups. An admin can make you a manager.`}
                    </EmptyState>
                  </Card>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{runs.map((g) => <RunCard key={g.portfolioId} g={g} />)}</div>
                )}
              </section>
              {invests.length > 0 && (
                <Card>
                  <CardHeader title={`Groups you invest in (${invests.length})`} subtitle="Your deposits, units and returns for these are on the member site." />
                  <ul className="divide-y divide-line">
                    {invests.map((g) => (
                      <li key={g.portfolioId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span><span className="font-medium text-ink-1">{g.name}</span> <span className="text-xs text-ink-3">{g.members} members · since {formatDateNpt(g.joinedAt)}</span></span>
                        <a href={`${config.memberAppUrl}/app/portfolios/${g.portfolioId}`} className="text-accent underline">Open on member site ↗</a>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </>
          );
        }}
      </Q>
      {can(PERM.GROUPS_CREATE) && <CreateGroup />}
      {can(PERM.GROUPS_VIEW_ALL) && <AllGroups />}
    </div>
  );
}
