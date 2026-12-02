import { Card, CardHeader } from '@/components/ui/Card';
import { Button, FormError, Notice } from '@/components/ui/Form';
import { Q } from '@/components/ui/kit';
import { Code } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useMailStatus, useMailTest } from '@/features/console';

export function MailCard() {
  const q = useMailStatus(true);
  const test = useMailTest();
  return (
    <Card>
      <CardHeader title="Email" subtitle="Invitations, sign-up and approval emails." />
      <Q q={q} height="h-24">
        {(m) => (
          <div className="space-y-3 p-4 text-sm">
            {m.mode === 'smtp' ? (
              <p className="flex flex-wrap items-center gap-2"><StatusBadge status="good">Sending</StatusBadge> <span className="text-ink-2">via {m.host}, from {m.from}</span></p>
            ) : (
              <>
                <p className="flex flex-wrap items-center gap-2"><StatusBadge status="warning">Not sending</StatusBadge> <span className="text-ink-2">SMTP isn't set up, so emails are saved as files.</span></p>
                <p className="text-xs text-ink-3">
                  Find them in <Code>nepse-api/{m.outboxDir}</Code>. To really send, set <Code>SMTP_HOST</Code>, <Code>SMTP_USER</Code> and <Code>SMTP_PASS</Code> in nepse-api's <Code>.env</Code> (see <Code>.env.example</Code>) and restart the API.
                </p>
              </>
            )}
            <Button variant="secondary" busy={test.isPending} onClick={() => test.mutate()}>Send me a test email</Button>
            {test.data && (test.data.ok
              ? <Notice>{test.data.mode === 'smtp' ? `Sent to ${test.data.to}. Check the inbox (and spam).` : `Saved to ${test.data.file}.`}</Notice>
              : <Notice tone="warning">Couldn't send: {test.data.error}</Notice>)}
            <FormError error={test.error} />
          </div>
        )}
      </Q>
    </Card>
  );
}
