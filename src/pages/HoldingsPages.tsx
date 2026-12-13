import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { DataTable, CellMain } from '@/components/ui/DataTable';
import { Button, Field, FormError, Input, Notice, Select, Textarea } from '@/components/ui/Form';
import { Modal, PageHeader, PnL, Q, StatTile } from '@/components/ui/kit';
import { EmptyState } from '@/components/ui/States';
import { documentUrl, useAdminAction, useAdminHoldings, useHoldingDetail } from '@/features/api';
import { apiSend } from '@/lib/api-client';
import { formatDateNpt, formatPercent, formatPrice, formatRs, formatTradeDate, formatUnits } from '@/lib/format';
import type { Holding } from '@/types';
import { useAdmin } from './AdminLayout';

export const ASSET_TYPES = [
  ['STOCK', 'Stock (NEPSE)'],
  ['MUTUAL_FUND', 'Mutual fund'],
  ['BOND', 'Bond / debenture'],
  ['FIXED_DEPOSIT', 'Fixed deposit'],
  ['GOLD', 'Gold'],
  ['REAL_ESTATE', 'Real estate'],
  ['CRYPTO', 'Crypto'],
  ['OTHER', 'Other'],
] as const;
const assetLabel = (t: string) => ASSET_TYPES.find(([k]) => k === t)?.[1] ?? t;

interface HoldingForm {
  assetType: string;
  symbol: string;
  name: string;
  sector: string;
  currentPrice: string;
  priceSource: 'MANUAL' | 'NEPSE';
  notes: string;
}

function HoldingEditor({ initial, holdingId, onDone }: { initial?: Holding & { notes?: string | null }; holdingId?: number; onDone: () => void }) {
  const { id } = useAdmin();
  const act = useAdminAction(id);
  const [f, setF] = useState<HoldingForm>({
    assetType: initial?.assetType ?? 'STOCK',
    symbol: initial?.symbol ?? '',
    name: initial?.name ?? '',
    sector: initial?.sector ?? '',
    currentPrice: initial ? String(initial.currentPrice) : '',
    priceSource: initial?.priceSource ?? 'NEPSE',
    notes: initial?.notes ?? '',
  });
  const listed = f.assetType === 'STOCK' || f.assetType === 'MUTUAL_FUND' || f.assetType === 'BOND';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = {
      assetType: f.assetType,
      symbol: f.symbol.trim() || null,
      name: f.name,
      sector: f.sector || null,
      priceSource: listed ? f.priceSource : 'MANUAL',
      notes: f.notes || null,
      ...(f.currentPrice !== '' && (f.priceSource === 'MANUAL' || !listed) ? { currentPrice: Number(f.currentPrice) } : {}),
    };
    act.mutate({ method: holdingId ? 'PATCH' : 'POST', path: holdingId ? `/holdings/${holdingId}` : '/holdings', body }, { onSuccess: onDone });
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="Asset type">
        <Select value={f.assetType} onChange={(e) => setF({ ...f, assetType: e.target.value })}>
          {ASSET_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
      </Field>
      <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={160} placeholder="e.g. Nabil Bank Limited" /></Field>
      {listed && (
        <>
          <Field label="NEPSE symbol"><Input value={f.symbol} onChange={(e) => setF({ ...f, symbol: e.target.value.toUpperCase() })} maxLength={20} placeholder="NABIL" /></Field>
          <Field label="Price source">
            <Select value={f.priceSource} onChange={(e) => setF({ ...f, priceSource: e.target.value as HoldingForm['priceSource'] })}>
              <option value="NEPSE">NEPSE auto-sync</option>
              <option value="MANUAL">Manual</option>
            </Select>
          </Field>
        </>
      )}
      <Field label="Sector (optional)"><Input value={f.sector} onChange={(e) => setF({ ...f, sector: e.target.value })} maxLength={120} placeholder="Filled from NEPSE when left empty" /></Field>
      {(!listed || f.priceSource === 'MANUAL') && (
        <Field label={f.assetType === 'FIXED_DEPOSIT' || f.assetType === 'REAL_ESTATE' ? 'Current value per unit (Rs)' : 'Current price (Rs)'}>
          <Input type="number" min="0" step="any" value={f.currentPrice} onChange={(e) => setF({ ...f, currentPrice: e.target.value })} />
        </Field>
      )}
      <Field label="Notes" className="sm:col-span-2"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={20000} placeholder="Why we bought it, maturity date, certificate number…" /></Field>
      <p className="text-xs text-ink-3 sm:col-span-2">Quantity and cost come from transactions. After adding the asset, record a buy on the Transactions page.</p>
      <div className="sm:col-span-2"><FormError error={act.error} /></div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit" busy={act.isPending}>{holdingId ? 'Save' : 'Add asset'}</Button>
      </div>
    </form>
  );
}

function PriceEditor({ h }: { h: Holding }) {
  const { id } = useAdmin();
  const act = useAdminAction(id);
  const [price, setPrice] = useState(String(h.currentPrice));
  return (
    <form className="flex items-center justify-end gap-1" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: 'POST', path: `/holdings/${h.id}/price`, body: { price: Number(price) } }); }}>
      <Input aria-label={`Price of ${h.name}`} type="number" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} className="w-24 py-1 text-right" />
      <Button type="submit" variant="ghost" busy={act.isPending} disabled={Number(price) === h.currentPrice}>Set</Button>
    </form>
  );
}

export function HoldingsPage() {
  const { id, canAdmin, canLead } = useAdmin();
  const q = useAdminHoldings(id);
  const act = useAdminAction(id);
  const [adding, setAdding] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const sync = (refresh: boolean) =>
    act.mutate(
      { method: 'POST', path: '/holdings/sync-prices', body: { refresh } },
      { onSuccess: (r) => { const res = r as { updated: number; failed: string[] }; setSyncMsg(`${res.updated} price(s) updated${res.failed.length ? `; NEPSE refresh failed for ${res.failed.join(', ')}` : ''}.`); } },
    );

  return (
    <div className="space-y-4">
      <PageHeader
                actions={
          <>
            {canLead && <Button variant="secondary" onClick={() => sync(false)} busy={act.isPending}>Apply latest NEPSE prices</Button>}
            {canLead && <Button variant="secondary" onClick={() => sync(true)} busy={act.isPending} title="Fetches each symbol from NEPSE first; slower">Refresh from NEPSE</Button>}
            {canAdmin && <Button onClick={() => setAdding(true)}>Add asset</Button>}
          </>
        }
      />
      {syncMsg && <Notice>{syncMsg}</Notice>}
      <FormError error={act.error} />
      <Card>
        <Q q={q}>
          {(d) => {
            const rows = d.holdings.filter((h) => showArchived || !h.archived);
            return rows.length === 0 ? (
              <EmptyState title="No assets yet">Add an asset, then record a buy on the Transactions page.</EmptyState>
            ) : (
              <>
                <CardHeader
                  title={`Holdings ${formatRs(d.marketValue)} · cash ${formatRs(d.cash)} · total ${formatRs(d.totalValue)}`}
                  actions={<label className="flex items-center gap-2 text-xs text-ink-2"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived</label>}
                />
                <DataTable
                  label="Holdings"
                  rows={rows}
                  rowKey={(h) => h.id}
                  rowClassName={(h) => (h.archived ? 'opacity-60' : undefined)}
                  columns={[
                    {
                      key: 'asset',
                      header: 'Asset',
                      cell: (h) => <CellMain sub={[h.symbol, assetLabel(h.assetType), h.sector, h.archived && 'archived'].filter(Boolean).join(' · ')}><Link to={String(h.id)} className="hover:underline">{h.name}</Link></CellMain>,
                    },
                    { key: 'qty', header: 'Qty', numeric: true, cell: (h) => h.quantity.toLocaleString('en-IN', { maximumFractionDigits: 4 }) },
                    { key: 'avg', header: 'Avg buy', numeric: true, cell: (h) => formatPrice(h.avgCost) },
                    { key: 'price', header: 'Price', numeric: true, cell: (h) => (canLead ? <PriceEditor h={h} /> : formatPrice(h.currentPrice)) },
                    { key: 'value', header: 'Value', numeric: true, cell: (h) => formatRs(h.marketValue) },
                    { key: 'unrealized', header: 'Unrealized', numeric: true, cell: (h) => <PnL value={h.unrealized} percent={h.unrealizedPercent} /> },
                    { key: 'source', header: 'Price source', meta: true, cell: (h) => <CellMain sub={formatDateNpt(h.priceUpdatedAt)} className="font-normal">{h.priceSource === 'NEPSE' ? 'NEPSE' : 'manual'}</CellMain> },
                  ]}
                />
              </>
            );
          }}
        </Q>
      </Card>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add an asset" wide>
        <HoldingEditor onDone={() => setAdding(false)} />
      </Modal>
    </div>
  );
}

export function HoldingDetailPage() {
  const { id, canAdmin } = useAdmin();
  const holdingId = Number(useParams().holdingId);
  const q = useHoldingDetail(id, holdingId);
  const act = useAdminAction(id);
  const [editing, setEditing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<{ busy: boolean; error: unknown }>({ busy: false, error: null });

  const uploadFile = async (file: File) => {
    const form = new FormData();
    form.set('file', file);
    setUpload({ busy: true, error: null });
    try {
      await apiSend('POST', `/portfolios/${id}/admin/holdings/${holdingId}/documents`, form);
      await q.refetch();
      setUpload({ busy: false, error: null });
    } catch (error) {
      setUpload({ busy: false, error });
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-4">
      <Link to=".." relative="path" className="text-sm text-accent underline">← All holdings</Link>
      <Q q={q}>
        {(h) => (
          <>
            <PageHeader
              title={h.name}
              subtitle={[h.symbol, assetLabel(h.assetType), h.sector].filter(Boolean).join(' · ')}
              actions={
                canAdmin && (
                  <>
                    <Button variant="secondary" onClick={() => act.mutate({ method: 'PATCH', path: `/holdings/${h.id}`, body: { archived: !h.archived } })}>{h.archived ? 'Unarchive' : 'Archive'}</Button>
                    <Button onClick={() => setEditing(true)}>Edit asset</Button>
                  </>
                )
              }
            />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile label="Quantity" value={h.quantity.toLocaleString('en-IN', { maximumFractionDigits: 4 })} />
              <StatTile label="Avg buy price" value={formatPrice(h.avgCost)} sub={`Cost ${formatRs(h.costBasis)}`} />
              <StatTile label="Current price" value={formatPrice(h.currentPrice)} sub={`${h.priceSource === 'NEPSE' ? 'NEPSE' : 'Manual'} · ${formatDateNpt(h.priceUpdatedAt)}`} />
              <StatTile label="Value" value={formatRs(h.marketValue)} sub={`${h.weightPercent.toFixed(1)}% of portfolio`} />
              <StatTile label="Unrealized" value={<PnL value={h.unrealized} />} sub={formatPercent(h.unrealizedPercent)} />
              <StatTile label="Realized" value={<PnL value={h.realized} />} />
              <StatTile label="Dividends" value={formatRs(h.income)} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Notes" />
                <p className="px-4 py-3 text-sm whitespace-pre-line text-ink-1">{h.notes || <span className="text-ink-3">No notes.</span>}</p>
              </Card>
              <Card>
                <CardHeader
                  title="Documents"
                  subtitle="PDF, images, Word or Excel · max 5 MB"
                  actions={canAdmin && (
                    <>
                      <input ref={fileRef} type="file" className="sr-only" accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx" onChange={(e) => e.target.files?.[0] && void uploadFile(e.target.files[0])} />
                      <Button variant="secondary" onClick={() => fileRef.current?.click()} busy={upload.busy}>Upload</Button>
                    </>
                  )}
                />
                <div className="px-4 pt-2"><FormError error={upload.error ?? act.error} /></div>
                {h.documents.length === 0 ? <p className="px-4 py-3 text-sm text-ink-3">No documents.</p> : (
                  <ul className="divide-y divide-line">
                    {h.documents.map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                        <a href={documentUrl(id, h.id, d.id)} target="_blank" rel="noreferrer" className="truncate text-accent underline">{d.fileName}</a>
                        <span className="flex shrink-0 items-center gap-2 text-xs text-ink-3">
                          {(d.size / 1024).toFixed(0)} KB · {formatDateNpt(d.createdAt)}
                          {canAdmin && <Button variant="ghost" onClick={() => window.confirm(`Delete ${d.fileName}?`) && act.mutate({ method: 'DELETE', path: `/holdings/${h.id}/documents/${d.id}` })}>Delete</Button>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
            <Card>
              <CardHeader title="Transactions" actions={<Link to="../../transactions" relative="path" className="text-xs text-accent underline">Record or edit on Transactions</Link>} />
              <DataTable
                label="Transactions"
                rows={h.transactions}
                rowKey={(t) => t.id}
                rowClassName={(t) => (t.status === 'REVERSED' ? 'line-through opacity-60' : undefined)}
                empty="No transactions yet"
                columns={[
                  { key: 'date', header: 'Date', meta: true, cell: (t) => formatTradeDate(t.date) },
                  { key: 'type', header: 'Type', cell: (t) => t.type.replace('_', ' ').toLowerCase() },
                  { key: 'qty', header: 'Qty', numeric: true, cell: (t) => (t.quantity !== null ? formatUnits(t.quantity) : '—') },
                  { key: 'price', header: 'Price / amount', numeric: true, cell: (t) => (t.price !== null ? formatPrice(t.price) : formatRs(t.amount)) },
                  { key: 'note', header: 'Note', meta: true, wrap: true, className: 'max-w-md', cell: (t) => t.note },
                ]}
              />
            </Card>
            <Modal open={editing} onClose={() => setEditing(false)} title={`Edit ${h.name}`} wide>
              <HoldingEditor initial={h} holdingId={h.id} onDone={() => setEditing(false)} />
            </Modal>
          </>
        )}
      </Q>
    </div>
  );
}
