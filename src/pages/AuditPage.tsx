import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button, Select } from '@/components/ui/Form';
import { PageHeader, Q, Table } from '@/components/ui/kit';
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

/** Append-only history: the database rejects any edit or delete of these rows. */
export function AuditPage() {
  const { id } = useAdmin();
  const [action, setAction] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const before = cursors[cursors.length - 1];
  const q = useAudit(id, action, before);

  return (
    <div className="space-y-4">
      <PageHeader title="Audit log" subtitle="Every action with who, what and when. Entries can't be edited or deleted, not even by the database user." />
      <Select aria-label="Area" value={action} onChange={(e) => { setAction(e.target.value); setCursors([]); }} className="w-56">
        {AREAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
      <Card>
        <Q q={q}>
          {(r) => (
            <>
              <Table>
                <thead><tr><th>When</th><th>Who</th><th>Action</th><th>What</th></tr></thead>
                <tbody>
                  {r.data.map((a) => (
                    <tr key={a.id}>
                      <td className="text-xs whitespace-nowrap">{formatInstantNpt(a.createdAt)}</td>
                      <td className="text-sm">{a.actorName ?? 'system'}</td>
                      <td className="font-mono text-xs">{a.action}</td>
                      <td className="max-w-xl text-sm whitespace-normal text-ink-1">
                        {a.summary}
                        {a.data !== null && a.data !== undefined && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-[11px] text-ink-3">Details</summary>
                            <pre className="mt-1 max-h-48 overflow-auto rounded bg-surface-2 p-2 text-[11px]">{JSON.stringify(a.data, null, 2)}</pre>
                          </details>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <div className="flex justify-between border-t border-line p-3">
                <Button variant="secondary" disabled={cursors.length === 0} onClick={() => setCursors((c) => c.slice(0, -1))}>Newer</Button>
                <Button variant="secondary" disabled={!r.meta.hasMore} onClick={() => r.meta.nextBefore && setCursors((c) => [...c, r.meta.nextBefore!])}>Older</Button>
              </div>
            </>
          )}
        </Q>
      </Card>
    </div>
  );
}
