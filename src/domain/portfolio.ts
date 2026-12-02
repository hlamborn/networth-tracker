import { addMonths, endOfMonth, monthOf, monthRange } from './dates';
import type { Account, AccountType, BalanceEntry, IsoDate, MonthKey } from './types';
import { ACCOUNT_TYPES } from './types';

/**
 * Pure portfolio calculations. Balances are point-in-time snapshots; between
 * snapshots an account is assumed to hold its last known value ("carry forward").
 * An account contributes nothing before its first snapshot.
 */

export type ByType = Record<AccountType, number>;

export const emptyByType = (): ByType =>
  Object.fromEntries(ACCOUNT_TYPES.map((t) => [t.id, 0])) as ByType;

export interface TimelinePoint {
  month: MonthKey;
  /** The date the value is taken at: month end, or `asOf` for the current month. */
  date: IsoDate;
  total: number;
  byType: ByType;
  byAccount: Record<string, number>;
}

/** Group entries per account, sorted ascending by date. */
export function indexEntries(entries: readonly BalanceEntry[]): Map<string, BalanceEntry[]> {
  const map = new Map<string, BalanceEntry[]>();
  for (const e of entries) {
    const list = map.get(e.accountId);
    if (list) list.push(e);
    else map.set(e.accountId, [e]);
  }
  for (const list of map.values()) list.sort((a, b) => a.date.localeCompare(b.date));
  return map;
}

/** Last snapshot on or before `date` (binary search over a sorted list). */
export function entryAsOf(sorted: readonly BalanceEntry[], date: IsoDate): BalanceEntry | undefined {
  let lo = 0;
  let hi = sorted.length - 1;
  let found: BalanceEntry | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid].date <= date) {
      found = sorted[mid];
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

export function snapshotAt(
  accounts: readonly Account[],
  index: Map<string, BalanceEntry[]>,
  date: IsoDate,
): Omit<TimelinePoint, 'month'> {
  const byType = emptyByType();
  const byAccount: Record<string, number> = {};
  let total = 0;
  for (const a of accounts) {
    const e = entryAsOf(index.get(a.id) ?? [], date);
    if (!e) continue;
    byAccount[a.id] = e.amount;
    byType[a.type] += e.amount;
    total += e.amount;
  }
  return { date, total, byType, byAccount };
}

/**
 * Month-by-month series from the first recorded month to `asOf`'s month.
 * Each point is the portfolio value at month end (or at `asOf` for the current month).
 */
export function buildTimeline(
  accounts: readonly Account[],
  entries: readonly BalanceEntry[],
  asOf: IsoDate,
): TimelinePoint[] {
  if (entries.length === 0) return [];
  const index = indexEntries(entries);
  const first = entries.reduce((min, e) => (e.date < min ? e.date : min), entries[0].date);
  const lastMonth = monthOf(asOf);
  const firstMonth = monthOf(first) > lastMonth ? lastMonth : monthOf(first);
  return monthRange(firstMonth, lastMonth).map((month) => {
    const date = month === lastMonth ? asOf : endOfMonth(month);
    return { month, ...snapshotAt(accounts, index, date) };
  });
}

export type RangeKey = '6M' | '1Y' | '3Y' | 'ALL';
export const RANGES: { id: RangeKey; label: string; months: number | null }[] = [
  { id: '6M', label: '6M', months: 6 },
  { id: '1Y', label: '1Y', months: 12 },
  { id: '3Y', label: '3Y', months: 36 },
  { id: 'ALL', label: 'All', months: null },
];

export function sliceRange(points: readonly TimelinePoint[], range: RangeKey): TimelinePoint[] {
  const months = RANGES.find((r) => r.id === range)?.months;
  if (!months || points.length === 0) return [...points];
  const cutoff = addMonths(points[points.length - 1].month, -months);
  return points.filter((p) => p.month >= cutoff);
}

export interface Change {
  amount: number;
  /** Fractional change, null when the base is zero. */
  pct: number | null;
}

export function change(from: number, to: number): Change {
  return { amount: to - from, pct: from === 0 ? null : (to - from) / Math.abs(from) };
}

export interface AccountSummary {
  account: Account;
  latest?: BalanceEntry;
  /** Change since the previous snapshot of this account. */
  sinceLast?: Change;
}

export interface PortfolioSummary {
  asOf: IsoDate;
  total: number;
  byType: ByType;
  /** vs. value at end of previous month. */
  monthChange: Change | null;
  /** vs. value 12 months earlier. */
  yearChange: Change | null;
  accounts: AccountSummary[];
  /** Most recent snapshot date across all accounts. */
  lastUpdated?: IsoDate;
}

export function summarise(
  accounts: readonly Account[],
  entries: readonly BalanceEntry[],
  asOf: IsoDate,
): PortfolioSummary {
  const index = indexEntries(entries);
  const now = snapshotAt(accounts, index, asOf);
  const prevMonthEnd = endOfMonth(addMonths(monthOf(asOf), -1));
  const yearAgo = endOfMonth(addMonths(monthOf(asOf), -12));
  const hasBefore = (d: IsoDate) => entries.some((e) => e.date <= d);

  const accountSummaries = accounts.map((account) => {
    const list = (index.get(account.id) ?? []).filter((e) => e.date <= asOf);
    const latest = list[list.length - 1];
    const prev = list[list.length - 2];
    return { account, latest, sinceLast: latest && prev ? change(prev.amount, latest.amount) : undefined };
  });

  return {
    asOf,
    total: now.total,
    byType: now.byType,
    monthChange: hasBefore(prevMonthEnd)
      ? change(snapshotAt(accounts, index, prevMonthEnd).total, now.total)
      : null,
    yearChange: hasBefore(yearAgo) ? change(snapshotAt(accounts, index, yearAgo).total, now.total) : null,
    accounts: accountSummaries,
    lastUpdated: entries.reduce<IsoDate | undefined>(
      (max, e) => (e.date <= asOf && (!max || e.date > max) ? e.date : max),
      undefined,
    ),
  };
}
