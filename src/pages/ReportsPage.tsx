import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Form';
import { PageHeader, Q } from '@/components/ui/kit';
import { reportUrl, useAdminMembers } from '@/features/api';
import { formatMonth } from '@/lib/format';
import { useAdmin } from './AdminLayout';

const lastMonth = () => {
  const d = new Date(Date.now() + 345 * 60_000);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
};

const linkBtn = 'inline-flex items-center rounded-md px-3 py-1.5 text-sm font-medium';

export function ReportsPage() {
  const { id } = useAdmin();
  const members = useAdminMembers(id);
  const [month, setMonth] = useState(lastMonth);
  const [membershipId, setMembershipId] = useState('');
  const mid = membershipId ? Number(membershipId) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader title="Reports" subtitle="Monthly statements per member: units, NAV, value, deposits and the portfolio's activity for the month." />
      <Card>
        <CardHeader title="Monthly statements" />
        <div className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Month"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required /></Field>
          <Q q={members} height="h-9">
            {(m) => (
              <Field label="Member">
                <Select value={membershipId} onChange={(e) => setMembershipId(e.target.value)}>
                  <option value="">All active members</option>
                  {m.members.map((x) => <option key={x.membershipId} value={x.membershipId}>{x.name}{x.status !== 'ACTIVE' ? ` (${x.status.toLowerCase()})` : ''}</option>)}
                </Select>
              </Field>
            )}
          </Q>
          <a href={reportUrl(id, month, 'pdf', mid)} className={`${linkBtn} bg-accent text-accent-ink hover:opacity-90`}>Download PDF</a>
          <a href={reportUrl(id, month, 'xlsx', mid)} className={`${linkBtn} border border-line text-ink-1 hover:bg-surface-2`}>Export Excel</a>
        </div>
        <p className="px-4 pb-4 text-xs text-ink-3">
          {formatMonth(month || lastMonth())}: {mid ? 'one statement' : 'one PDF page per member, or one Excel row per member plus an activity sheet'}. Past months use the NAV recorded at month end; the current month uses today's NAV.
        </p>
      </Card>
    </div>
  );
}
