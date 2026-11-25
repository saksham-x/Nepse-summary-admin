import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Select } from '@/components/ui/Form';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { config } from '@/config';
import { useCreatePortfolio, useLogout, useMe } from '@/features/api';

const TYPES = [
  { value: 'GROUP', label: 'Group', hint: 'Friends or family pool money every month and share the returns by units.' },
  { value: 'SOLO', label: 'Solo', hint: 'Track your own investments. Only you are a member.' },
  { value: 'MANAGED', label: 'Managed', hint: 'You invest on behalf of members who contribute but don’t trade.' },
];

export function PortfolioPicker() {
  const me = useMe().data!;
  const logout = useLogout();
  const create = useCreatePortfolio();
  const navigate = useNavigate();
  const manageable = me.memberships.filter((m) => m.role !== 'MEMBER');
  const [form, setForm] = useState({ name: '', type: 'GROUP', contributionAmount: '1000', dueDay: '10', initialUnitPrice: '10' });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { name: form.name, type: form.type, contributionAmount: Number(form.contributionAmount), dueDay: Number(form.dueDay), initialUnitPrice: Number(form.initialUnitPrice) },
      { onSuccess: (p) => navigate(`/portfolios/${p.id}/settings`) },
    );
  };

  return (
    <div className="min-h-dvh bg-surface-0">
      <header className="border-b border-line bg-surface-1">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <img src="/favicon.svg" alt="" className="size-6" />
          <span className="font-semibold text-ink-1">Portfolio admin</span>
          <span className="ml-auto truncate text-xs text-ink-3">{me.email}</span>
          <Button variant="secondary" onClick={() => logout.mutate()}>Log out</Button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <Card>
          <CardHeader title="Portfolios you manage" subtitle="Portfolios where you are an admin or leader." />
          {manageable.length === 0 ? (
            <p className="px-4 py-6 text-sm text-ink-2">
              You don't manage any portfolio yet. Create one below, or ask an admin to make you a leader.{' '}
              <a href={`${config.memberAppUrl}/app`} className="text-accent underline">Go to the member site</a>
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {manageable.map((m) => (
                <li key={m.portfolioId}>
                  <Link to={`/portfolios/${m.portfolioId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2">
                    <span>
                      <span className="font-medium text-ink-1">{m.portfolioName}</span>
                      <span className="ml-2 text-xs text-ink-3">{m.portfolioType.toLowerCase()} · {m.role.toLowerCase()}</span>
                    </span>
                    {m.portfolioStatus === 'SUSPENDED' ? <StatusBadge status="critical">Suspended</StatusBadge> : <span aria-hidden className="text-ink-3">→</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {me.isPlatformAdmin && (
          <p className="text-sm text-ink-2">
            Platform admin: open any portfolio read-only from <a href={`${config.memberAppUrl}/platform-admin/portfolios`} className="text-accent underline">Platform admin → Portfolios</a>.
          </p>
        )}

        <Card>
          <CardHeader title="Create a portfolio" subtitle="You become its admin. Everything here can be changed later in Settings." />
          <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-2">
            <Field label="Name" className="sm:col-span-2">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={120} placeholder="e.g. Friends Investment Club" />
            </Field>
            <Field label="Type" hint={TYPES.find((t) => t.value === form.type)?.hint} className="sm:col-span-2">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
            </Field>
            <Field label="Monthly contribution (Rs)">
              <Input type="number" min="0" step="1" value={form.contributionAmount} onChange={(e) => setForm({ ...form, contributionAmount: e.target.value })} />
            </Field>
            <Field label="Due day of month (1–28)">
              <Input type="number" min="1" max="28" value={form.dueDay} onChange={(e) => setForm({ ...form, dueDay: e.target.value })} />
            </Field>
            <Field label="Starting unit price (Rs)" hint="NAV per unit before anyone deposits. 10 is common.">
              <Input type="number" min="0.01" step="0.01" value={form.initialUnitPrice} onChange={(e) => setForm({ ...form, initialUnitPrice: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <FormError error={create.error} />
              <Button type="submit" className="mt-2" busy={create.isPending}>Create portfolio</Button>
            </div>
          </form>
        </Card>
      </main>
    </div>
  );
}
