import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Button, Field, FormError, Input, Notice } from '@/components/ui/Form';
import { contributionLabel, Q, StatusCell } from '@/components/ui/kit';
import { useAdminAction, useTracker } from '@/features/api';
import { formatMonth, formatRs, formatTradeDate } from '@/lib/format';
import { useAdmin } from './AdminLayout';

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
              <DataTable
                label="Contributions"
                rows={t.rows}
                rowKey={(r) => r.membershipId}
                empty="No active members"
                columns={[
                  { key: 'member', header: 'Member', sticky: true, className: 'font-medium', cell: (r) => r.name },
                  ...t.months.map((month, i): Column<(typeof t.rows)[number]> => ({
                    key: month,
                    header: formatMonth(month),
                    align: 'center',
                    cell: (r) => {
                      const c = r.cells[i];
                      return c && (
                        <StatusCell
                          status={c.status}
                          title={`${r.name} · ${formatMonth(c.period)}: ${contributionLabel(c.status)}${c.paid ? ` · paid ${formatRs(c.paid)}` : ''}${c.outstanding ? ` · owes ${formatRs(c.outstanding)}` : ''} · due ${formatTradeDate(c.dueDate)}`}
                        />
                      );
                    },
                  })),
                  { key: 'outstanding', header: 'Outstanding', numeric: true, cell: (r) => (r.outstanding > 0 ? formatRs(r.outstanding) : '—') },
                  { key: 'actions', actions: true, hidden: !canLead, cell: (r) => r.outstanding > 0 && <Button variant="ghost" onClick={() => remind([r.membershipId], r.name)}>Remind</Button> },
                ]}
              />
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
