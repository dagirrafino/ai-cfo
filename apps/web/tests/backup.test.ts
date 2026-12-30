import { describe, expect, it } from 'vitest';
import { sampleWorkspace } from '@/lib/finance/sample';
import { buildLedger, cashAt } from '@/lib/finance/ledger';
import { fromBackup, toBackup } from '@/lib/store/backup';

const sample = sampleWorkspace('2026-12-18');

describe('backup', () => {
  it('comes back exactly as it was', () => {
    expect(fromBackup(toBackup(sample))).toEqual(sample);
  });
  it('refuses other files', () => {
    expect(() => fromBackup('hello')).toThrow('not an AI CFO backup');
    expect(() => fromBackup('[]')).toThrow('not an AI CFO backup');
    expect(() =>
      fromBackup(toBackup({ ...sample, company: { ...sample.company, currency: 'XXX' } })),
    ).toThrow(/company.currency/);
  });
  it('refuses links that leave the app', () => {
    for (const href of ['javascript:alert(1)', 'https://example.com', '//example.com']) {
      const chat = [
        { id: '1', role: 'assistant' as const, text: 'x', sources: [{ label: 'x', href }] },
      ];
      expect(() => fromBackup(toBackup({ ...sample, chat })), href).toThrow();
    }
  });
});

describe('example company', () => {
  it.each(['2026-12-18', '2027-01-01', '2028-02-29', '2026-03-31'])('makes sense on %s', (day) => {
    const w = sampleWorkspace(day);
    const { overview, months } = buildLedger(w.transactions, w.company.balance);
    expect(w).toEqual(sampleWorkspace(day));
    expect(fromBackup(toBackup(w))).toEqual(w);
    expect(overview?.runwayState).toBe('burning');
    expect(
      Math.min(
        ...w.transactions.map((t) => cashAt(w.transactions, w.company.balance, t.date) ?? 0),
      ),
    ).toBeGreaterThan(0);
    expect(overview?.runwayMonths).toBeGreaterThan(4);
    expect(overview?.runwayMonths).toBeLessThan(30);
    expect(months.filter((m) => m.complete).length).toBeGreaterThanOrEqual(11);
  });
});
