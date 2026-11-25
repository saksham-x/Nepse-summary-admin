import { useState, type FormEvent } from 'react';
import { Card } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Select, Textarea } from '@/components/ui/Form';
import { Modal, PageHeader, Q, Table } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { useAdminAction, useAdminHoldings, useTransactions } from '@/features/api';
import { formatPrice, formatRs, formatTradeDate, formatUnits } from '@/lib/format';
import type { Transaction } from '@/types';
import { useAdmin } from './AdminLayout';

const TYPES = [
  ['BUY', 'Buy', 'Shares bought; cash goes down by quantity × price + fees.'],
  ['SELL', 'Sell', 'Shares sold; cash goes up by quantity × price − fees.'],
  ['DIVIDEND', 'Cash dividend', 'Cash received; fees = tax withheld.'],
  ['BONUS_SHARE', 'Bonus shares', 'Free shares; adds quantity at no cost.'],
  ['RIGHT_SHARE', 'Right shares', 'Shares bought at the right price; cash goes down.'],
  ['FEE', 'Fee', 'Broker, DP, bank or other charges paid from cash.'],
  ['WITHDRAWAL', 'Withdrawal', 'Cash taken out of the portfolio (not an exit payout).'],
  ['ADJUSTMENT', 'Cash adjustment', 'Signed correction to book cash (+ or −).'],
] as const;
type TxType = (typeof TYPES)[number][0];
const USES_HOLDING = new Set<TxType>(['BUY', 'SELL', 'BONUS_SHARE', 'RIGHT_SHARE', 'DIVIDEND']);
const USES_QTY = new Set<TxType>(['BUY', 'SELL', 'BONUS_SHARE', 'RIGHT_SHARE']);
const USES_PRICE = new Set<TxType>(['BUY', 'SELL', 'RIGHT_SHARE']);
const USES_AMOUNT = new Set<TxType>(['DIVIDEND', 'FEE', 'WITHDRAWAL', 'ADJUSTMENT']);

const today = () => new Date(Date.now() + 345 * 60_000).toISOString().slice(0, 10);
const label = (t: string) => TYPES.find(([k]) => k === t)?.[1] ?? t.replace('_', ' ').toLowerCase();

function TxEditor({ tx, onDone }: { tx?: Transaction; onDone: () => void }) {
  const { id } = useAdmin();
  const holdings = useAdminHoldings(id);
  const act = useAdminAction(id);
  const [f, setF] = useState({
    type: (tx?.type ?? 'BUY') as TxType,
    date: tx?.date ?? today(),
    holdingId: tx?.holdingId ? String(tx.holdingId) : '',
    quantity: tx?.quantity !== null && tx?.quantity !== undefined ? String(tx.quantity) : '',
    price: tx?.price !== null && tx?.price !== undefined ? String(tx.price) : '',
    amount: tx?.amount !== null && tx?.amount !== undefined ? String(tx.amount) : '',
    fees: tx ? String(tx.fees) : '0',
    note: '',
  });
  const n = (v: string) => (v === '' ? null : Number(v));
  const preview =
    USES_PRICE.has(f.type) && f.quantity && f.price
      ? `${f.type === 'SELL' ? 'Cash in' : 'Cash out'}: ${formatRs(Number(f.quantity) * Number(f.price) + (f.type === 'SELL' ? -1 : 1) * Number(f.fees || 0))}`
      : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = {
      type: f.type,
      date: f.date,
      holdingId: USES_HOLDING.has(f.type) && f.holdingId ? Number(f.holdingId) : null,
      quantity: USES_QTY.has(f.type) ? n(f.quantity) : null,
      price: USES_PRICE.has(f.type) ? n(f.price) : null,
      amount: USES_AMOUNT.has(f.type) ? n(f.amount) : null,
      fees: Number(f.fees || 0),
      note: f.note,
    };
    act.mutate({ method: tx ? 'PATCH' : 'POST', path: tx ? `/transactions/${tx.id}` : '/transactions', body }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="Type" hint={TYPES.find(([k]) => k === f.type)?.[2]} className="sm:col-span-2">
        <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as TxType })}>
          {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
      </Field>
      <Field label="Date"><Input type="date" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field>
      {USES_HOLDING.has(f.type) && (
        <Field label={f.type === 'DIVIDEND' ? 'Asset (optional)' : 'Asset'}>
          <Select value={f.holdingId} onChange={(e) => setF({ ...f, holdingId: e.target.value })} required={f.type !== 'DIVIDEND'}>
            <option value="">Choose…</option>
            {holdings.data?.holdings.filter((h) => !h.archived).map((h) => <option key={h.id} value={h.id}>{h.name}{h.symbol ? ` (${h.symbol})` : ''}</option>)}
          </Select>
        </Field>
      )}
      {USES_QTY.has(f.type) && <Field label="Quantity"><Input type="number" min="0" step="any" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} required /></Field>}
      {USES_PRICE.has(f.type) && <Field label="Price per unit (Rs)"><Input type="number" min="0" step="any" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} required /></Field>}
      {USES_AMOUNT.has(f.type) && (
        <Field label={f.type === 'ADJUSTMENT' ? 'Amount (Rs, negative to reduce cash)' : 'Amount (Rs)'}>
          <Input type="number" step="any" min={f.type === 'ADJUSTMENT' ? undefined : '0'} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required />
        </Field>
      )}
      {f.type !== 'BONUS_SHARE' && f.type !== 'ADJUSTMENT' && (
        <Field label={f.type === 'DIVIDEND' ? 'Tax / fees withheld (Rs)' : 'Fees (Rs)'}><Input type="number" min="0" step="any" value={f.fees} onChange={(e) => setF({ ...f, fees: e.target.value })} /></Field>
      )}
      <Field label={tx ? 'Why are you changing this? (required)' : 'Note for members (required)'} className="sm:col-span-2">
        <Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} required minLength={3} maxLength={500} placeholder={tx ? 'e.g. Price corrected from the broker contract note' : 'e.g. Bought on the dip after Q2 results'} />
      </Field>
      {preview && <p className="tabular text-sm text-ink-2 sm:col-span-2">{preview}</p>}
      <div className="sm:col-span-2"><FormError error={act.error} /></div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" busy={act.isPending}>{tx ? 'Save changes' : 'Record transaction'}</Button>
      </div>
    </form>
  );
}

function ReverseForm({ tx, onDone }: { tx: Transaction; onDone: () => void }) {
  const { id } = useAdmin();
  const act = useAdminAction(id);
  const [note, setNote] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); act.mutate({ method: 'POST', path: `/transactions/${tx.id}/reverse`, body: { note } }, { onSuccess: onDone }); }} className="space-y-3">
      <p className="text-sm text-ink-2">The transaction stays in the history, crossed out, and stops counting toward cash and holdings. Members see your note.</p>
      <Field label="Reason (required)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} required minLength={3} maxLength={500} autoFocus /></Field>
      <FormError error={act.error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="danger" busy={act.isPending}>Reverse</Button>
      </div>
    </form>
  );
}

export function TransactionsPage() {
  const { id, canAdmin } = useAdmin();
  const q = useTransactions(id);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [reversing, setReversing] = useState<Transaction | null>(null);
  const [filter, setFilter] = useState('');

  return (
    <div className="space-y-4">
      <PageHeader
        title="Transactions"
        subtitle="Every change needs a note, and edits and reversals are kept in the audit log. Deposits and exit payouts are managed on their own pages."
        actions={canAdmin && <Button onClick={() => setCreating(true)}>Record transaction</Button>}
      />
      <Select aria-label="Filter by type" value={filter} onChange={(e) => setFilter(e.target.value)} className="w-48">
        <option value="">All types</option>
        {[...TYPES.map(([k, l]) => [k, l] as const), ['DEPOSIT', 'Deposit'] as const, ['EXIT_PAYOUT', 'Exit payout'] as const].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </Select>
      <Card>
        <Q q={q}>
          {(rows) => {
            const list = rows.filter((t) => !filter || t.type === filter);
            return list.length === 0 ? (
              <EmptyState title="No transactions" />
            ) : (
              <Table>
                <thead><tr><th>Date</th><th>Type</th><th>Asset</th><th className="text-right!">Qty</th><th className="text-right!">Price / amount</th><th className="text-right!">Fees</th><th>Note</th><th /></tr></thead>
                <tbody>
                  {list.map((t) => {
                    const reversed = t.status === 'REVERSED';
                    return (
                      <tr key={t.id} className={reversed ? 'opacity-60' : undefined}>
                        <td className="text-xs whitespace-nowrap">{formatTradeDate(t.date)}<p className="text-[11px] text-ink-3">#{t.id}</p></td>
                        <td className={reversed ? 'line-through' : undefined}>{label(t.type)}</td>
                        <td className="text-sm">{t.holdingName ?? '—'}</td>
                        <td className="tabular text-right">{t.quantity !== null ? formatUnits(t.quantity) : '—'}</td>
                        <td className="tabular text-right">{t.price !== null ? formatPrice(t.price) : formatRs(t.amount)}</td>
                        <td className="tabular text-right">{t.fees ? formatPrice(t.fees) : '—'}</td>
                        <td className="max-w-xs min-w-48 text-xs whitespace-normal text-ink-2">
                          {t.note}
                          {reversed && <p className="mt-0.5 text-critical">Reversed: {t.reverseNote}</p>}
                        </td>
                        <td className="whitespace-nowrap">
                          {canAdmin && !reversed && !t.linked && (
                            <div className="flex justify-end">
                              <Button variant="ghost" onClick={() => setEditing(t)}>Edit</Button>
                              <Button variant="ghost" onClick={() => setReversing(t)}>Reverse</Button>
                            </div>
                          )}
                          {t.linked && <span className="text-[11px] text-ink-3">via {t.linked === 'deposit' ? 'Deposits' : 'Exits'}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            );
          }}
        </Q>
      </Card>
      <Modal open={creating} onClose={() => setCreating(false)} title="Record a transaction" wide>
        <TxEditor onDone={() => setCreating(false)} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit transaction #${editing?.id}`} wide>
        {editing && <TxEditor tx={editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={!!reversing} onClose={() => setReversing(null)} title={`Reverse transaction #${reversing?.id}`}>
        {reversing && <ReverseForm tx={reversing} onDone={() => setReversing(null)} />}
      </Modal>
    </div>
  );
}
