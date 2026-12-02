import type { Account, BalanceEntry, Settings } from '../domain/types';

/**
 * Ports (Dependency Inversion): the application depends on these abstractions,
 * never on IndexedDB/Dexie directly. Swap in a cloud-sync adapter later without
 * touching services or UI.
 */
export interface AccountRepository {
  list(): Promise<Account[]>;
  get(id: string): Promise<Account | undefined>;
  save(account: Account): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface BalanceRepository {
  list(): Promise<BalanceEntry[]>;
  listForAccount(accountId: string): Promise<BalanceEntry[]>;
  findByAccountAndDate(accountId: string, date: string): Promise<BalanceEntry | undefined>;
  saveMany(entries: BalanceEntry[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteForAccount(accountId: string): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<Settings>;
  save(settings: Settings): Promise<void>;
}

/** Runs a unit of work atomically across repositories. */
export interface UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T>;
}

export interface Clock {
  today(): string;
  nowIso(): string;
}

export type IdGenerator = () => string;

/** Simple observer so read models refresh after any write. */
export class ChangeNotifier {
  private listeners = new Set<() => void>();
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  notify(): void {
    this.listeners.forEach((fn) => fn());
  }
}
