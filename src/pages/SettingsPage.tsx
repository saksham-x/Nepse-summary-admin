import { useEffect, useState, type FormEvent } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, Field, FormError, Input, Notice, Select, Textarea } from '@/components/ui/Form';
import { PageHeader, Q } from '@/components/ui/kit';
import { useAdminAction, useSettings } from '@/features/api';
import type { PortfolioSettings } from '@/types';
import { useAdmin } from './AdminLayout';

type Form = Omit<PortfolioSettings, 'id' | 'status' | 'createdAt' | 'initialUnitPrice'>;

function SettingsForm({ initial }: { initial: PortfolioSettings }) {
  const { id, canAdmin } = useAdmin();
  const act = useAdminAction(id);
  const [f, setF] = useState<Form>(initial);
  const [saved, setSaved] = useState(false);
  useEffect(() => setF(initial), [initial]);

  const pd = (k: keyof Form['paymentDetails']) => ({
    value: f.paymentDetails[k] ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, paymentDetails: { ...f.paymentDetails, [k]: e.target.value || null } }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const { name, type, contributionAmount, dueDay, graceDays, lateFee, startMonth, membersSeeTracker, membersSeeShares, paymentDetails } = f;
    act.mutate(
      { method: 'PATCH', path: '/settings', body: { name, type, contributionAmount: Number(contributionAmount), dueDay: Number(dueDay), graceDays: Number(graceDays), lateFee: Number(lateFee), startMonth, membersSeeTracker, membersSeeShares, paymentDetails } },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={!canAdmin} className="space-y-4">
        <Card>
          <CardHeader title="Portfolio" />
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={120} /></Field>
            <Field label="Type" hint="Solo allows a single member. Managed: you invest for members who only contribute.">
              <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Form['type'] })}>
                <option value="GROUP">Group</option>
                <option value="SOLO">Solo</option>
                <option value="MANAGED">Managed</option>
              </Select>
            </Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Contributions and late rules" />
          <div className="grid gap-3 p-4 sm:grid-cols-3">
            <Field label="Monthly amount (Rs)"><Input type="number" min="0" step="any" value={f.contributionAmount} onChange={(e) => setF({ ...f, contributionAmount: Number(e.target.value) })} /></Field>
            <Field label="Due day (1–28)"><Input type="number" min="1" max="28" value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: Number(e.target.value) })} /></Field>
            <Field label="First contribution month"><Input type="month" value={f.startMonth} onChange={(e) => setF({ ...f, startMonth: e.target.value })} required /></Field>
            <Field label="Grace days" hint="Days after the due day before a payment counts as late."><Input type="number" min="0" max="60" value={f.graceDays} onChange={(e) => setF({ ...f, graceDays: Number(e.target.value) })} /></Field>
            <Field label="Late fee (Rs)" hint="Added to what a late member owes for that month."><Input type="number" min="0" step="any" value={f.lateFee} onChange={(e) => setF({ ...f, lateFee: Number(e.target.value) })} /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Where members pay" subtitle="Shown on the member's “Pay this month” screen." />
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Bank name"><Input {...pd('bankName')} maxLength={120} /></Field>
            <Field label="Branch"><Input {...pd('branch')} maxLength={120} /></Field>
            <Field label="Account name"><Input {...pd('accountName')} maxLength={120} /></Field>
            <Field label="Account number"><Input {...pd('accountNumber')} maxLength={60} /></Field>
            <Field label="eSewa ID"><Input {...pd('esewaId')} maxLength={60} /></Field>
            <Field label="eSewa account name"><Input {...pd('esewaName')} maxLength={120} /></Field>
            <Field label="Instructions" className="sm:col-span-2"><Textarea {...pd('instructions')} maxLength={1000} placeholder="e.g. Put your name in the remarks." /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Privacy" />
          <div className="space-y-2 p-4 text-sm text-ink-1">
            <label className="flex items-center gap-2"><input type="checkbox" checked={f.membersSeeTracker} onChange={(e) => setF({ ...f, membersSeeTracker: e.target.checked })} /> Members can see the group contribution tracker</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={f.membersSeeShares} onChange={(e) => setF({ ...f, membersSeeShares: e.target.checked })} /> Members can see each other's units and shares</label>
          </div>
        </Card>
      </fieldset>
      <FormError error={act.error} />
      {saved && <Notice>Settings saved.</Notice>}
      {canAdmin ? <Button type="submit" busy={act.isPending}>Save settings</Button> : <p className="text-sm text-ink-3">Only the admin can change settings.</p>}
    </form>
  );
}

export function SettingsPage() {
  const { id } = useAdmin();
  const q = useSettings(id);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" />
      <Q q={q}>{(s) => <SettingsForm initial={s} />}</Q>
    </div>
  );
}
