/**
 * Core domain model. Pure data + invariants — no framework or storage concerns.
 */

export type AccountType = 'cash' | 'stocks' | 'pension' | 'other';

export interface AccountTypeInfo {
  id: AccountType;
  label: string;
  description: string;
}

/** Fixed display order. Order also drives chart colour slots, so never reorder casually. */
export const ACCOUNT_TYPES: readonly AccountTypeInfo[] = [
  { id: 'cash', label: 'Cash', description: 'Current accounts, savings, premium bonds' },
  { id: 'stocks', label: 'Stocks & shares', description: 'ISAs, GIAs, funds, shares' },
  { id: 'pension', label: 'Pension', description: 'Workplace, SIPP, personal pensions' },
  { id: 'other', label: 'Other', description: 'Crypto, property equity, anything else' },
] as const;

export const isAccountType = (v: unknown): v is AccountType =>
  typeof v === 'string' && ACCOUNT_TYPES.some((t) => t.id === v);

export const accountTypeLabel = (t: AccountType): string =>
  ACCOUNT_TYPES.find((x) => x.id === t)?.label ?? t;

/** ISO calendar date, YYYY-MM-DD. */
export type IsoDate = string;
/** Calendar month, YYYY-MM. */
export type MonthKey = string;

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** Optional provider / institution, e.g. "Vanguard". */
  provider?: string;
  /** Archived accounts stay in history but are hidden from the update form. */
  archived: boolean;
  createdAt: string;
}

/**
 * A balance snapshot: "account X was worth Y on date D".
 * Amount is stored in minor units (pence/cents) to avoid floating-point drift.
 * Invariant: at most one entry per (accountId, date).
 */
export interface BalanceEntry {
  id: string;
  accountId: string;
  date: IsoDate;
  amount: number;
  note?: string;
}

export interface Settings {
  currency: string;
  theme: 'system' | 'light' | 'dark';
}

export const DEFAULT_SETTINGS: Settings = { currency: 'GBP', theme: 'system' };

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}
