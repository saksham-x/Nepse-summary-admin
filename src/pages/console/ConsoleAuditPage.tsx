import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button, Select } from '@/components/ui/Form';
import { PageHeader, Q, Table } from '@/components/ui/kit';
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
      <PageHeader title="Audit log" subtitle="Everything that happened across the platform: who, what and when. Entries can't be edited or deleted." />
      <Select aria-label="Area" value={action} onChange={(e) => { setAction(e.target.value); setCursors([]); }} className="w-60">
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
                      <td className="max-w-xl text-sm whitespace-normal text-ink-1">{a.summary}</td>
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
