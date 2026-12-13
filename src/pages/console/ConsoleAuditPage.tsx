import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { DataTable, Pager } from '@/components/ui/DataTable';
import { Select } from '@/components/ui/Form';
import { PageHeader, Q } from '@/components/ui/kit';
import { useConsoleAudit } from '@/features/console';
import { formatInstantNpt } from '@/lib/format';

const AREAS = [
  ['', 'Everything'],
  ['user.', 'Users & sign-ups'],
  ['role.', 'Roles'],
  ['permission.', 'Permissions'],
  ['portfolio.', 'Groups'],
  ['member.', 'Group members & invites'],
  ['deposit.', 'Deposits'],
  ['transaction.', 'Transactions'],
  ['platform.', 'Platform admin'],
] as const;

export function ConsoleAuditPage() {
  const [action, setAction] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const q = useConsoleAudit(action, cursors[cursors.length - 1]);
  return (
    <div className="space-y-4">
      <PageHeader title="Audit log" />
      <Select aria-label="Area" value={action} onChange={(e) => { setAction(e.target.value); setCursors([]); }} className="w-60">
        {AREAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
      <Card>
        <Q q={q}>
          {(r) => (
            <DataTable
              label="Audit log"
              rows={r.data}
              rowKey={(a) => a.id}
              empty="Nothing recorded yet"
              columns={[
                { key: 'when', header: 'When', meta: true, cell: (a) => formatInstantNpt(a.createdAt) },
                { key: 'who', header: 'Who', cell: (a) => a.actorName ?? 'system' },
                { key: 'action', header: 'Action', className: 'font-mono text-xs', cell: (a) => a.action },
                { key: 'what', header: 'What', wrap: true, className: 'max-w-xl', cell: (a) => a.summary },
              ]}
              footer={
                <Pager
                  hasPrev={cursors.length > 0}
                  hasNext={r.meta.hasMore}
                  onPrev={() => setCursors((c) => c.slice(0, -1))}
                  onNext={() => r.meta.nextBefore && setCursors((c) => [...c, r.meta.nextBefore!])}
                  prevLabel="Newer"
                  nextLabel="Older"
                />
              }
            />
          )}
        </Q>
      </Card>
    </div>
  );
}
