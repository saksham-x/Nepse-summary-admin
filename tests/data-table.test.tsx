import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DataTable, type Column } from '@/components/ui/DataTable';

type Row = { id: number; name: string; group: string; amount: number };
const rows: Row[] = [
  { id: 1, name: 'Alpha', group: 'A', amount: 10 },
  { id: 2, name: 'Beta', group: 'A', amount: 20 },
  { id: 3, name: 'Gamma', group: 'B', amount: 30 },
];
const columns: Column<Row>[] = [
  { key: 'name', header: 'Name', cell: (r) => r.name },
  { key: 'amount', header: 'Amount', numeric: true, cell: (r) => r.amount },
  { key: 'secret', header: 'Secret', hidden: true, cell: () => 'hidden-cell' },
];

describe('DataTable', () => {
  it('renders headers and cells, skipping hidden columns', () => {
    const html = renderToStaticMarkup(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />);
    expect(html).toContain('>Name</th>');
    expect(html).toContain('Gamma');
    expect(html).not.toContain('Secret');
    expect(html).not.toContain('hidden-cell');
    expect(html).toMatch(/<td class="[^"]*text-right[^"]*tabular[^"]*">10<\/td>/);
  });

  it('inserts one header row per group', () => {
    const html = renderToStaticMarkup(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} groupBy={(r) => r.group} />);
    expect(html.match(/scope="colgroup"/g)).toHaveLength(2);
    expect(html).toMatch(/colspan="2"/i);
  });

  it('shows the empty state instead of an empty table', () => {
    const html = renderToStaticMarkup(<DataTable columns={columns} rows={[]} rowKey={(r) => r.id} empty="Nothing here" />);
    expect(html).toContain('Nothing here');
    expect(html).not.toContain('<table');
  });
});
