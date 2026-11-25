import { useState, type FormEvent } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Select, Textarea } from '@/components/ui/Form';
import { Modal, PageHeader, Q, StatTile, Table } from '@/components/ui/kit';
import { useAdminAction, useCash } from '@/features/api';
import { formatDateNpt, formatRs, formatRsSigned, formatTradeDate } from '@/lib/format';
import type { CashAccount } from '@/types';
import { useAdmin } from './AdminLayout';

const KINDS = ['BANK', 'BROKER', 'ESEWA', 'CASH', 'OTHER'] as const;

function AccountForm({ account, onDone }: { account?: CashAccount; onDone: () => void }) {
  const { id } = useAdmin();
  const act = useAdminAction(id);
  const [f, setF] = useState({ name: account?.name ?? '', kind: account?.kind ?? 'BANK', accountRef: account?.accountRef ?? '', balance: account ? String(account.balance) : '0' });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate(
      { method: account ? 'PATCH' : 'POST', path: account ? `/cash/accounts/${account.id}` : '/cash/accounts', body: { name: f.name, kind: f.kind, accountRef: f.accountRef || null, balance: Number(f.balance) } },
      { onSuccess: onDone },
    );
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={120} placeholder="e.g. NIC Asia savings" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kind">
          <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as CashAccount['kind'] })}>{KINDS.map((k) => <option key={k} value={k}>{k.toLowerCase()}</option>)}</Select>
        </Field>
        <Field label="Account no. / ID"><Input value={f.accountRef} onChange={(e) => setF({ ...f, accountRef: e.target.value })} maxLength={120} /></Field>
      </div>
      <Field label="Balance on the statement today (Rs)"><Input type="number" step="any" value={f.balance} onChange={(e) => setF({ ...f, balance: e.target.value })} required /></Field>
      <FormError error={act.error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" busy={act.isPending}>Save</Button>
      </div>
    </form>
  );
}

export function CashPage() {
  const { id, canAdmin } = useAdmin();
  const q = useCash(id);
  const act = useAdminAction(id);
  const [editing, setEditing] = useState<CashAccount | 'new' | null>(null);
  const [rec, setRec] = useState({ open: false, note: '', postAdjustment: true });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cash"
        subtitle="Book cash is worked out from every transaction. Compare it with what your bank, broker and eSewa statements say."
        actions={canAdmin && (
          <>
            <Button variant="secondary" onClick={() => setEditing('new')}>Add account</Button>
            <Button onClick={() => setRec({ ...rec, open: true })}>Reconcile</Button>
          </>
        )}
      />
      <Q q={q}>
        {(c) => (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatTile label="Book cash" value={formatRs(c.bookBalance)} />
              <StatTile label="Reported by accounts" value={formatRs(c.reportedBalance)} />
              <StatTile label="Difference" value={formatRsSigned(c.difference)} tone={Math.abs(c.difference) >= 0.01 ? 'warning' : undefined} sub={Math.abs(c.difference) < 0.01 ? 'In balance ✓' : 'Find the missing transaction, or post an adjustment'} />
            </div>
            <Card>
              <CardHeader title="Accounts" />
              {c.accounts.length === 0 ? <p className="px-4 py-4 text-sm text-ink-3">Add the bank, broker and eSewa accounts that hold the group's money.</p> : (
                <Table>
                  <thead><tr><th>Account</th><th>Kind</th><th className="text-right!">Balance</th><th>As of</th><th /></tr></thead>
                  <tbody>
                    {c.accounts.map((a) => (
                      <tr key={a.id}>
                        <td className="font-medium">{a.name}<p className="text-[11px] font-normal text-ink-3">{a.accountRef}</p></td>
                        <td className="text-xs">{a.kind.toLowerCase()}</td>
                        <td className="tabular text-right">{formatRs(a.balance)}</td>
                        <td className="text-xs">{formatTradeDate(a.balanceAsOf)}</td>
                        <td>
                          {canAdmin && (
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" onClick={() => setEditing(a)}>Update balance</Button>
                              <Button variant="ghost" onClick={() => window.confirm(`Remove ${a.name}?`) && act.mutate({ method: 'DELETE', path: `/cash/accounts/${a.id}` })}>Remove</Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Reconciliation history" />
                <ul className="divide-y divide-line">
                  {c.reconciliations.length === 0 && <li className="px-4 py-4 text-sm text-ink-3">None yet.</li>}
                  {c.reconciliations.map((r) => (
                    <li key={r.id} className="px-4 py-2.5 text-sm">
                      <p className="tabular text-ink-1">Book {formatRs(r.bookBalance)} · reported {formatRs(r.reportedBalance)} · <span className="font-semibold">{formatRsSigned(r.difference)}</span>{r.adjustmentTxId && <span className="text-xs text-ink-3"> (adjustment #{r.adjustmentTxId})</span>}</p>
                      <p className="text-xs text-ink-2">{r.note} · {formatDateNpt(r.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card>
                <CardHeader title="Recent cash movements" />
                <ul className="divide-y divide-line">
                  {c.recentFlows.map((t) => (
                    <li key={t.id} className="flex justify-between gap-3 px-4 py-2 text-sm">
                      <span className="min-w-0 truncate">{formatTradeDate(t.date)} · {t.type.replace('_', ' ').toLowerCase()} {t.holdingName ? `· ${t.holdingName}` : ''}</span>
                      <span className="tabular shrink-0 text-ink-1">{t.price !== null && t.quantity !== null ? formatRs(t.price * t.quantity) : formatRs(t.amount)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
            <Modal open={rec.open} onClose={() => setRec({ ...rec, open: false })} title="Reconcile cash">
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  act.mutate({ method: 'POST', path: '/cash/reconcile', body: { note: rec.note, postAdjustment: rec.postAdjustment } }, { onSuccess: () => setRec({ open: false, note: '', postAdjustment: true }) });
                }}
              >
                <p className="tabular text-sm text-ink-2">Book {formatRs(c.bookBalance)} vs reported {formatRs(c.reportedBalance)}: difference {formatRsSigned(c.difference)}. Update each account's balance first.</p>
                <label className="flex items-center gap-2 text-sm text-ink-1">
                  <input type="checkbox" checked={rec.postAdjustment} onChange={(e) => setRec({ ...rec, postAdjustment: e.target.checked })} />
                  Post an adjustment so book cash matches the accounts
                </label>
                <Field label="Note (required)"><Textarea value={rec.note} onChange={(e) => setRec({ ...rec, note: e.target.value })} required minLength={3} maxLength={500} placeholder="e.g. November bank statement; bank interest not recorded" /></Field>
                <FormError error={act.error} />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setRec({ ...rec, open: false })}>Cancel</Button>
                  <Button type="submit" busy={act.isPending}>Save reconciliation</Button>
                </div>
              </form>
            </Modal>
          </>
        )}
      </Q>
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add account' : 'Update account'}>
        {editing !== null && <AccountForm account={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}
