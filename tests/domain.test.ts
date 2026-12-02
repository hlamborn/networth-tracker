import { describe, expect, it } from 'vitest';
import { addMonths, endOfMonth, isValidIsoDate, monthRange } from '../src/domain/dates';
import { parseAmount } from '../src/domain/money';
import { buildTimeline, entryAsOf, sliceRange, summarise } from '../src/domain/portfolio';
import type { Account, BalanceEntry } from '../src/domain/types';

const acc = (id: string, type: Account['type']): Account => ({ id, name: id, type, archived: false, createdAt: id });
const e = (accountId: string, date: string, pounds: number): BalanceEntry => ({ id: `${accountId}-${date}`, accountId, date, amount: pounds * 100 });

describe('dates', () => {
  it('handles month arithmetic across years', () => {
    expect(addMonths('2025-11', 3)).toBe('2026-02');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(monthRange('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(endOfMonth('2024-02')).toBe('2024-02-29');
  });
  it('validates ISO dates', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2024-2-1')).toBe(false);
  });
});

describe('parseAmount', () => {
  it.each([
    ['1234', 123400],
    ['£1,234.56', 123456],
    ['-50.5', -5050],
    ['1 234,5', 123450],
    ['0.1', 10],
    ['  ', null],
  ])('%s → %s', (input, expected) => expect(parseAmount(input)).toBe(expected));
  it('rejects garbage', () => expect(() => parseAmount('abc')).toThrow());
});

describe('portfolio', () => {
  const accounts = [acc('cash', 'cash'), acc('isa', 'stocks'), acc('pen', 'pension')];
  const entries = [
    e('cash', '2026-01-15', 1000),
    e('isa', '2026-01-31', 5000),
    e('cash', '2026-03-10', 1500),
    e('pen', '2026-03-31', 20000),
    e('isa', '2026-04-02', 5600),
  ];

  it('finds the last entry as of a date', () => {
    const sorted = entries.filter((x) => x.accountId === 'cash');
    expect(entryAsOf(sorted, '2026-01-14')).toBeUndefined();
    expect(entryAsOf(sorted, '2026-02-28')?.amount).toBe(100000);
    expect(entryAsOf(sorted, '2026-03-10')?.amount).toBe(150000);
  });

  it('carries balances forward month by month', () => {
    const tl = buildTimeline(accounts, entries, '2026-04-15');
    expect(tl.map((p) => p.month)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04']);
    expect(tl.map((p) => p.total / 100)).toEqual([6000, 6000, 26500, 27100]);
    expect(tl[3].date).toBe('2026-04-15');
    expect(tl[2].byType).toEqual({ cash: 150000, stocks: 500000, pension: 2000000, other: 0 });
    expect(tl[0].byAccount.pen).toBeUndefined();
  });

  it('slices ranges from the latest month', () => {
    const tl = buildTimeline(accounts, entries, '2026-04-15');
    expect(sliceRange(tl, '6M')).toHaveLength(4);
    expect(sliceRange(tl, 'ALL')).toHaveLength(4);
  });

  it('summarises totals and changes', () => {
    const s = summarise(accounts, entries, '2026-04-15');
    expect(s.total).toBe(2710000);
    expect(s.monthChange?.amount).toBe(60000); // vs 31 Mar
    expect(s.yearChange).toBeNull(); // no data 12 months back
    expect(s.lastUpdated).toBe('2026-04-02');
    const isa = s.accounts.find((a) => a.account.id === 'isa')!;
    expect(isa.sinceLast?.amount).toBe(60000);
    expect(isa.sinceLast?.pct).toBeCloseTo(0.12);
  });

  it('returns an empty timeline with no data', () => {
    expect(buildTimeline(accounts, [], '2026-04-15')).toEqual([]);
  });
});
