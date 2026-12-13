import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { DataTable, CellMain } from '@/components/ui/DataTable';
import { Button, Field, FormError, Input, Select } from '@/components/ui/Form';
import { Modal, PageHeader, Q } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/Tabs';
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

function CreateGroupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    <Modal open={open} onClose={onClose} title="New group" wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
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
        <Field label="Starting unit price (Rs)">
          <Input type="number" min="0.01" step="0.01" value={form.initialUnitPrice} onChange={(e) => setForm({ ...form, initialUnitPrice: e.target.value })} />
        </Field>
        <div className="space-y-3 sm:col-span-2">
          <FormError error={create.error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" busy={create.isPending}>Create group</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function AllGroups() {
  const [search, setSearch] = useState('');
  const q = useAllGroups(search);
  return (
    <Card>
      <div className="border-b border-line p-3">
        <Input type="search" aria-label="Search groups" placeholder="Search groups" value={search} onChange={(e) => setSearch(e.target.value)} className="h-8 w-64 py-1" />
      </div>
      <Q q={q}>
        {(rows) => (
          <DataTable
            label="All groups"
            rows={rows}
            rowKey={(g) => g.id}
            empty={search ? 'No groups match' : 'No groups yet'}
            columns={[
              {
                key: 'group',
                header: 'Group',
                cell: (g) => (
                  <CellMain sub={g.type.toLowerCase()}>
                    <Link to={`/portfolios/${g.id}`} className="hover:underline">{g.name}</Link>
                    {g.status === 'SUSPENDED' && <> <StatusBadge status="critical">Suspended</StatusBadge></>}
                  </CellMain>
                ),
              },
              { key: 'manager', header: 'Manager', meta: true, cell: (g) => g.managers.map((m) => m.name).join(', ') || '—' },
              { key: 'members', header: 'Members', numeric: true, cell: (g) => <>{g.members}{g.pendingInvitations > 0 && <span className="text-xs text-ink-3"> +{g.pendingInvitations} invited</span>}</> },
              { key: 'monthly', header: 'Monthly', numeric: true, cell: (g) => formatRs(g.contributionAmount) },
              { key: 'value', header: 'Value', numeric: true, cell: (g) => formatRs(g.value) },
              { key: 'created', header: 'Created', meta: true, hideBelow: 'md', cell: (g) => formatDateNpt(g.createdAt) },
            ]}
          />
        )}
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

type GroupTab = 'run' | 'invest' | 'all';

export function GroupsPage() {
  const me = useMe().data!;
  const can = useCan();
  const q = useMyGroups();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const groups = q.data ?? [];
  const runs = groups.filter((g) => g.role !== 'MEMBER');
  const invests = groups.filter((g) => g.role === 'MEMBER');
  const tabs = [
    { value: 'run' as const, label: 'Groups you run', count: runs.length },
    ...(invests.length > 0 ? [{ value: 'invest' as const, label: 'Investing', count: invests.length }] : []),
    ...(can(PERM.GROUPS_VIEW_ALL) ? [{ value: 'all' as const, label: 'All groups' }] : []),
  ];
  const wanted = params.get('tab') as GroupTab | null;
  const tab: GroupTab = tabs.some((t) => t.value === wanted) ? wanted! : 'run';

  return (
    <div className="space-y-5">
      <PageHeader title="Groups" />
      <Tabs<GroupTab>
        label="Groups"
        value={tab}
        onChange={(t) => setParams(t === 'run' ? {} : { tab: t }, { replace: true })}
        tabs={tabs}
        actions={can(PERM.GROUPS_CREATE) && <Button onClick={() => setCreating(true)}>New group</Button>}
      >
        {tab === 'all' ? (
          <AllGroups />
        ) : (
          <Q q={q}>
            {() =>
              tab === 'run' ? (
                runs.length === 0 ? (
                  <Card>
                    <EmptyState title="You don't run any group yet">
                      {can(PERM.GROUPS_CREATE) ? <Button onClick={() => setCreating(true)}>New group</Button> : `Your role (${me.role?.name ?? 'none'}) can't create groups.`}
                    </EmptyState>
                  </Card>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{runs.map((g) => <RunCard key={g.portfolioId} g={g} />)}</div>
                )
              ) : (
                <Card>
                  <ul className="divide-y divide-line">
                    {invests.map((g) => (
                      <li key={g.portfolioId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span><span className="font-medium text-ink-1">{g.name}</span> <span className="text-xs text-ink-3">{g.members} members · since {formatDateNpt(g.joinedAt)}</span></span>
                        <a href={`${config.memberAppUrl}/app/portfolios/${g.portfolioId}`} className="text-accent underline">Member site ↗</a>
                      </li>
                    ))}
                  </ul>
                </Card>
              )
            }
          </Q>
        )}
      </Tabs>
      {can(PERM.GROUPS_CREATE) && <CreateGroupModal open={creating} onClose={() => setCreating(false)} />}
    </div>
  );
}
