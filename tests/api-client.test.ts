import { describe, expect, it } from 'vitest';
import { buildUrl } from '../src/lib/api-client';
import { formatMonth, formatRs, formatRsSigned } from '../src/lib/format';

describe('buildUrl', () => {
  it('skips empty params so optional filters stay out of the URL', () => {
    expect(buildUrl('/portfolios/1/admin/reports/statement', { month: '2026-11', format: 'pdf', membershipId: undefined }, '/api/v1')).toBe(
      '/api/v1/portfolios/1/admin/reports/statement?month=2026-11&format=pdf',
    );
  });
});

describe('money formatting', () => {
  it('uses Indian digit grouping and a real minus sign', () => {
    expect(formatRs(123456.5)).toBe('Rs 1,23,456.50');
    expect(formatRsSigned(-45.5)).toBe('−Rs 45.50');
    expect(formatMonth('2026-01')).toBe('Jan 2026');
  });
});
