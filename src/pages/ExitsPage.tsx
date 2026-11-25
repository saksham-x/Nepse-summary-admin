import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button, Field, FormError, Input } from '@/components/ui/Form';
import { ExitBadge, Modal, PageHeader, Q } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { useAdminAction, useExits } from '@/features/api';
import { formatDateNpt, formatRs, formatUnits } from '@/lib/format';
import type { AdminExit } from '@/types';
import { useAdmin } from './AdminLayout';

export function ExitsPage() {
  const { id, canAdmin } = useAdmin();
  const q = useExits(id);
  const act = useAdminAction(id);
  const [dialog, setDialog] = useState<{ kind: 'reject' | 'paid'; exit: AdminExit } | null>(null);
  const [text, setText] = useState('');

  const close = () => {
    setDialog(null);
    setText('');
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Exits" subtitle="Approving fixes the payout at today's NAV. Marking it paid records the cash out, redeems the units and closes the membership." />
      <FormError error={act.error} />
      <Card>
        <Q q={q}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState title="No exit requests" />
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-start justify-between gap-4 px-4 py-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-ink-1">{e.memberName}</p>
                        <ExitBadge status={e.status} />
                      </div>
                      <p className="text-xs text-ink-3">Requested {formatDateNpt(e.requestedAt)}{e.approvedAt ? ` · approved ${formatDateNpt(e.approvedAt)}` : ''}{e.paidAt ? ` · paid ${formatDateNpt(e.paidAt)}` : ''}</p>
                      {e.reason && <p className="text-sm text-ink-2">“{e.reason}”</p>}
                      {e.status === 'REQUESTED' && (
                        <p className="tabular text-sm text-ink-1">At today's NAV: {formatUnits(e.currentUnits)} units × {formatUnits(e.currentNav)} = <span className="font-semibold">{formatRs(e.estimateAtCurrentNav)}</span></p>
                      )}
                      {e.payoutAmount !== null && (
                        <p className="tabular text-sm text-ink-1">Payout {formatRs(e.payoutAmount)} = {formatUnits(e.units)} units × NAV {formatUnits(e.navAtApproval)}</p>
                      )}
                      {e.rejectionReason && <p className="text-sm text-ink-2">Rejected: {e.rejectionReason}</p>}
                      {e.paidReference && <p className="text-xs text-ink-3">Payment reference: {e.paidReference}</p>}
                    </div>
                    {canAdmin && (
                      <div className="flex gap-2">
                        {e.status === 'REQUESTED' && (
                          <Button onClick={() => window.confirm(`Approve ${e.memberName}'s exit at about ${formatRs(e.estimateAtCurrentNav)}?`) && act.mutate({ method: 'POST', path: `/exits/${e.id}/approve` })} busy={act.isPending}>
                            Approve at current NAV
                          </Button>
                        )}
                        {e.status === 'APPROVED' && <Button onClick={() => setDialog({ kind: 'paid', exit: e })}>Mark paid</Button>}
                        {(e.status === 'REQUESTED' || e.status === 'APPROVED') && <Button variant="danger" onClick={() => setDialog({ kind: 'reject', exit: e })}>Reject</Button>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )
          }
        </Q>
      </Card>
      <Modal open={dialog !== null} onClose={close} title={dialog?.kind === 'paid' ? `Mark ${dialog.exit.memberName}'s payout as paid` : `Reject ${dialog?.exit.memberName}'s request`}>
        {dialog && (
          <form
            className="space-y-3"
            onSubmit={(ev) => {
              ev.preventDefault();
              act.mutate(
                dialog.kind === 'paid'
                  ? { method: 'POST', path: `/exits/${dialog.exit.id}/paid`, body: { reference: text || undefined } }
                  : { method: 'POST', path: `/exits/${dialog.exit.id}/reject`, body: { reason: text } },
                { onSuccess: close },
              );
            }}
          >
            {dialog.kind === 'paid' && <p className="tabular text-sm text-ink-2">{formatRs(dialog.exit.payoutAmount)} leaves the portfolio's cash and {formatUnits(dialog.exit.units)} units are removed.</p>}
            <Field label={dialog.kind === 'paid' ? 'Bank / eSewa reference (optional)' : 'Reason (the member sees this)'}>
              <Input value={text} onChange={(e) => setText(e.target.value)} required={dialog.kind === 'reject'} minLength={dialog.kind === 'reject' ? 3 : undefined} maxLength={dialog.kind === 'paid' ? 120 : 500} autoFocus />
            </Field>
            <FormError error={act.error} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={close}>Cancel</Button>
              <Button type="submit" variant={dialog.kind === 'paid' ? 'primary' : 'danger'} busy={act.isPending}>{dialog.kind === 'paid' ? 'Confirm payment' : 'Reject'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
