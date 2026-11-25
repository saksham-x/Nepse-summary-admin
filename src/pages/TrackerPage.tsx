import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Notice } from '@/components/ui/Form';
import { contributionLabel, PageHeader, Q, StatusCell, Table } from '@/components/ui/kit';
import { useAdminAction, useTracker } from '@/features/api';
import { formatMonth, formatRs, formatTradeDate } from '@/lib/format';
import { useAdmin } from './AdminLayout';

/** Members × months grid with one-tap reminders. */
export function TrackerPage() {
  const { id, canLead } = useAdmin();
  const [range, setRange] = useState({ from: '', to: '' });
  const q = useTracker(id, range.from || undefined, range.to || undefined);
  const act = useAdminAction(id);
  const [sent, setSent] = useState<string | null>(null);

  const remind = (membershipIds: number[], label: string) =>
    act.mutate({ method: 'POST', path: '/reminders', body: { membershipIds } }, { onSuccess: (r) => setSent(`${label}: ${(r as { reminded: number }).reminded} reminder(s) sent.`) });

  return (
    <div className="space-y-4">
      <PageHeader title="Contribution tracker" subtitle="Reminders appear in the member's alerts (in-app; no SMS or email is sent)." />
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><Input type="month" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label="To"><Input type="month" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
        <Legend />
      </div>
      {sent && <Notice>{sent}</Notice>}
      <FormError error={act.error} />
      <Q q={q}>
        {(t) => {
          const owing = t.rows.filter((r) => r.outstanding > 0);
          return (
            <Card>
              <CardHeader
                title={`Rs ${t.contributionAmount.toLocaleString('en-IN')} per month, due day ${t.dueDay}${t.graceDays ? ` + ${t.graceDays} grace days` : ''}${t.lateFee ? `, late fee Rs ${t.lateFee.toLocaleString('en-IN')}` : ''}`}
                actions={canLead && owing.length > 0 && <Button onClick={() => remind(owing.map((r) => r.membershipId), 'Everyone who owes')} busy={act.isPending}>Remind all who owe ({owing.length})</Button>}
              />
              <Table>
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-surface-1">Member</th>
                    {t.months.map((m) => <th key={m} className="text-center!">{formatMonth(m)}</th>)}
                    <th className="text-right!">Outstanding</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {t.rows.map((r) => (
                    <tr key={r.membershipId}>
                      <td className="sticky left-0 z-10 bg-surface-1 font-medium text-ink-1">{r.name}</td>
                      {r.cells.map((c) => (
                        <td key={c.period} className="text-center">
                          <StatusCell
                            status={c.status}
                            title={`${r.name} · ${formatMonth(c.period)}: ${contributionLabel(c.status)}${c.paid ? ` · paid ${formatRs(c.paid)}` : ''}${c.outstanding ? ` · owes ${formatRs(c.outstanding)}` : ''} · due ${formatTradeDate(c.dueDate)}`}
                          />
                        </td>
                      ))}
                      <td className="tabular text-right">{r.outstanding > 0 ? formatRs(r.outstanding) : '—'}</td>
                      <td>{canLead && r.outstanding > 0 && <Button variant="ghost" onClick={() => remind([r.membershipId], r.name)}>Remind</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          );
        }}
      </Q>
    </div>
  );
}

function Legend() {
  const items = ['PAID', 'PENDING', 'DUE', 'LATE', 'NOT_REQUIRED'] as const;
  return (
    <ul aria-label="Legend" className="ml-auto flex flex-wrap items-center gap-3 text-xs text-ink-2">
      {items.map((s) => (
        <li key={s} className="flex items-center gap-1.5"><StatusCell status={s} title={contributionLabel(s)} /> {contributionLabel(s)}</li>
      ))}
    </ul>
  );
}
