import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { DataTable, Pager } from '@/components/ui/DataTable';
import { Select } from '@/components/ui/Form';
import { Q } from '@/components/ui/kit';
import { useAudit } from '@/features/api';
import { formatInstantNpt } from '@/lib/format';
import { useAdmin } from './AdminLayout';

const AREAS = [
  ['', 'Everything'],
  ['deposit.', 'Deposits'],
  ['transaction.', 'Transactions'],
  ['holding.', 'Holdings & prices'],
  ['member.', 'Members'],
  ['exit.', 'Exits'],
  ['cash.', 'Cash'],
  ['portfolio.', 'Settings'],
  ['tracker.', 'Reminders'],
  ['report.', 'Reports'],
  ['platform.', 'Platform admin'],
] as const;

export function AuditPage() {
  const { id } = useAdmin();
  const [action, setAction] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const before = cursors[cursors.length - 1];
  const q = useAudit(id, action, before);

  return (
    <div className="space-y-4">
      <Select aria-label="Area" value={action} onChange={(e) => { setAction(e.target.value); setCursors([]); }} className="w-56">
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
                {
                  key: 'what',
                  header: 'What',
                  wrap: true,
                  className: 'max-w-xl',
                  cell: (a) => (
                    <>
                      {a.summary}
                      {a.data !== null && a.data !== undefined && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-[11px] text-ink-3">Details</summary>
                          <pre className="mt-1 max-h-48 overflow-auto rounded bg-surface-2 p-2 text-[11px]">{JSON.stringify(a.data, null, 2)}</pre>
                        </details>
                      )}
                    </>
                  ),
                },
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
