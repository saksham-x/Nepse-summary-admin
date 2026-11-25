import { useState, type FormEvent } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Select } from '@/components/ui/Form';
import { DepositBadge, Modal, PageHeader, Q, Table } from '@/components/ui/kit';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/States';
import { screenshotUrl, useAdminAction, useAdminMembers, useDashboard, useDeposits } from '@/features/api';
import { formatInstantNpt, formatMonth, formatRs, formatUnits } from '@/lib/format';
import type { Deposit, DepositStatus } from '@/types';
import { useAdmin } from './AdminLayout';

/** Kathmandu calendar date/month (UTC+05:45). */
const today = () => new Date(Date.now() + 345 * 60_000).toISOString().slice(0, 10);
const thisMonth = () => today().slice(0, 7);

function ManualDeposit({ onClose }: { onClose: () => void }) {
  const { id } = useAdmin();
  const members = useAdminMembers(id);
  const settings = useDashboard(id).data?.portfolio;
  const act = useAdminAction(id);
  const [f, setF] = useState({ membershipId: '', amount: String(settings?.contributionAmount ?? ''), period: thisMonth(), method: 'CASH', reference: '', note: '', receivedOn: today() });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    act.mutate(
      { method: 'POST', path: '/deposits/manual', body: { membershipId: Number(f.membershipId), amount: Number(f.amount), period: f.period, method: f.method, reference: f.reference || undefined, note: f.note || undefined, receivedOn: f.receivedOn } },
      { onSuccess: onClose },
    );
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-ink-2">For money you received directly. It is approved immediately and converted to units at the current NAV.</p>
      <Field label="Member">
        <Select value={f.membershipId} onChange={(e) => setF({ ...f, membershipId: e.target.value })} required>
          <option value="">Choose…</option>
          {members.data?.members.filter((m) => m.status === 'ACTIVE').map((m) => <option key={m.membershipId} value={m.membershipId}>{m.name}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (Rs)"><Input type="number" min="1" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></Field>
        <Field label="For month"><Input type="month" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })} required /></Field>
      </div>
      <Field label="Received on" hint="Payments received by the due date (plus grace days) don't get the late fee.">
        <Input type="date" value={f.receivedOn} max={today()} onChange={(e) => setF({ ...f, receivedOn: e.target.value })} required />
      </Field>
      <Field label="Method">
        <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
          {['CASH', 'BANK', 'ESEWA', 'KHALTI', 'OTHER'].map((m) => <option key={m} value={m}>{m.toLowerCase()}</option>)}
        </Select>
      </Field>
      <Field label="Reference (optional)"><Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} maxLength={120} /></Field>
      <Field label="Note (optional)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={500} /></Field>
      <FormError error={act.error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" busy={act.isPending}>Record deposit</Button>
      </div>
    </form>
  );
}

function ReviewCard({ d }: { d: Deposit }) {
  const { id, canLead } = useAdmin();
  const act = useAdminAction(id);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  return (
    <li className="grid gap-4 px-4 py-4 sm:grid-cols-[180px_1fr]">
      {d.hasScreenshot ? (
        <a href={screenshotUrl(id, d.id)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-line bg-surface-2" title="Open full size">
          <img src={screenshotUrl(id, d.id)} alt={`Payment screenshot from ${d.memberName}`} className="h-44 w-full object-contain" loading="lazy" />
        </a>
      ) : (
        <div className="grid h-44 place-items-center rounded-md border border-dashed border-line text-xs text-ink-3">No screenshot</div>
      )}
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-base font-semibold text-ink-1">{d.memberName}</p>
          <p className="tabular text-xl font-semibold text-ink-1">{formatRs(d.amount)}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-ink-3">For</dt><dd>{formatMonth(d.period)}</dd></div>
          <div><dt className="text-xs text-ink-3">Method</dt><dd>{d.method.toLowerCase()}</dd></div>
          <div><dt className="text-xs text-ink-3">Reference</dt><dd className="truncate">{d.reference ?? '—'}</dd></div>
          <div><dt className="text-xs text-ink-3">Submitted</dt><dd className="text-xs">{formatInstantNpt(d.submittedAt)}</dd></div>
        </dl>
        {d.note && <p className="text-sm text-ink-2">“{d.note}”</p>}
        <FormError error={act.error} />
        {canLead &&
          (rejecting ? (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                act.mutate({ method: 'POST', path: `/deposits/${d.id}/reject`, body: { reason } });
              }}
            >
              <Field label="Reason the member will see" className="min-w-56 flex-1">
                <Input value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={500} autoFocus placeholder="e.g. Amount not received in the bank account" />
              </Field>
              <Button variant="secondary" onClick={() => setRejecting(false)}>Cancel</Button>
              <Button type="submit" variant="danger" busy={act.isPending}>Reject</Button>
            </form>
          ) : (
            <div className="flex gap-2">
              <Button onClick={() => act.mutate({ method: 'POST', path: `/deposits/${d.id}/approve` })} busy={act.isPending}>Approve & issue units</Button>
              <Button variant="danger" onClick={() => setRejecting(true)}>Reject…</Button>
            </div>
          ))}
      </div>
    </li>
  );
}

export function DepositsPage() {
  const { id, canLead } = useAdmin();
  const [status, setStatus] = useState<DepositStatus | ''>('PENDING');
  const q = useDeposits(id, status);
  const [manual, setManual] = useState(false);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Deposits"
        subtitle="Approving converts the deposit into units at the NAV just before it, so nobody is diluted."
        actions={canLead && <Button onClick={() => setManual(true)}>Add cash deposit</Button>}
      />
      <SegmentedControl<DepositStatus | ''>
        label="Status"
        size="md"
        value={status}
        onChange={setStatus}
        options={[
          { value: 'PENDING', label: 'Queue' },
          { value: 'APPROVED', label: 'Approved' },
          { value: 'REJECTED', label: 'Rejected' },
          { value: '', label: 'All' },
        ]}
      />
      <Card>
        <Q q={q}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState title={status === 'PENDING' ? 'Queue is empty' : 'No deposits'}>{status === 'PENDING' ? 'New member submissions will appear here.' : undefined}</EmptyState>
            ) : status === 'PENDING' ? (
              <>
                <CardHeader title={`${rows.length} waiting for review`} subtitle="Oldest first. Check the screenshot against your bank or eSewa statement." />
                <ul className="divide-y divide-line">{rows.map((d) => <ReviewCard key={d.id} d={d} />)}</ul>
              </>
            ) : (
              <Table>
                <thead><tr><th>Member</th><th>For</th><th className="text-right!">Amount</th><th>Method</th><th>Status</th><th className="text-right!">Units @ NAV</th><th>Receipt</th><th>Proof</th></tr></thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.id}>
                      <td className="font-medium">{d.memberName}<p className="text-[11px] font-normal text-ink-3">{formatInstantNpt(d.submittedAt)}</p></td>
                      <td>{formatMonth(d.period)}</td>
                      <td className="tabular text-right">{formatRs(d.amount)}</td>
                      <td className="text-xs">{d.method.toLowerCase()}</td>
                      <td><DepositBadge status={d.status} />{d.rejectionReason && <p className="mt-1 max-w-56 text-xs whitespace-normal text-ink-2">{d.rejectionReason}</p>}</td>
                      <td className="tabular text-right text-xs">{d.unitsIssued !== null ? `${formatUnits(d.unitsIssued)} @ ${formatUnits(d.navAtApproval)}` : '—'}</td>
                      <td className="text-xs">{d.receiptNo ?? '—'}</td>
                      <td>{d.hasScreenshot ? <a href={screenshotUrl(id, d.id)} target="_blank" rel="noreferrer" className="text-xs text-accent underline">View</a> : <span className="text-xs text-ink-3">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )
          }
        </Q>
      </Card>
      <Modal open={manual} onClose={() => setManual(false)} title="Add a cash deposit">
        <ManualDeposit onClose={() => setManual(false)} />
      </Modal>
    </div>
  );
}
