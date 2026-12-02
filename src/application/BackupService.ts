import { isValidIsoDate } from '../domain/dates';
import type { Account, BalanceEntry, Settings } from '../domain/types';
import { DomainError, isAccountType } from '../domain/types';
import type { AccountRepository, BalanceRepository, ChangeNotifier, Clock, SettingsRepository, UnitOfWork } from './ports';

export interface BackupFile {
  app: 'networth-tracker';
  version: 1;
  exportedAt: string;
  settings: Settings;
  accounts: Account[];
  entries: BalanceEntry[];
}

/** Export/import of all data as JSON — the user's safety net for a local-first app. */
export class BackupService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly balances: BalanceRepository,
    private readonly settings: SettingsRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly notifier: ChangeNotifier,
  ) {}

  async export(): Promise<BackupFile> {
    const [accounts, entries, settings] = await Promise.all([
      this.accounts.list(),
      this.balances.list(),
      this.settings.get(),
    ]);
    return { app: 'networth-tracker', version: 1, exportedAt: this.clock.nowIso(), settings, accounts, entries };
  }

  /** Replaces all data with the backup's contents after validating it. */
  async import(raw: unknown): Promise<{ accounts: number; entries: number }> {
    const data = parseBackup(raw);
    await this.uow.run(async () => {
      await this.clearInternal();
      for (const a of data.accounts) await this.accounts.save(a);
      await this.balances.saveMany(data.entries);
      await this.settings.save(data.settings);
    });
    this.notifier.notify();
    return { accounts: data.accounts.length, entries: data.entries.length };
  }

  async clearAll(): Promise<void> {
    await this.uow.run(() => this.clearInternal());
    this.notifier.notify();
  }

  private async clearInternal(): Promise<void> {
    for (const a of await this.accounts.list()) {
      await this.balances.deleteForAccount(a.id);
      await this.accounts.delete(a.id);
    }
    // Orphaned entries (shouldn't exist, but be thorough).
    for (const e of await this.balances.list()) await this.balances.delete(e.id);
  }
}

export function parseBackup(raw: unknown): BackupFile {
  const fail = (why: string): never => {
    throw new DomainError(`This file isn't a valid backup (${why})`);
  };
  if (!raw || typeof raw !== 'object') fail('not JSON');
  const o = raw as Record<string, unknown>;
  if (o.app !== 'networth-tracker' || o.version !== 1) fail('unrecognised format');
  if (!Array.isArray(o.accounts) || !Array.isArray(o.entries)) fail('missing data');
  const accounts = (o.accounts as Record<string, unknown>[]).map((a) => {
    if (typeof a.id !== 'string' || typeof a.name !== 'string' || !isAccountType(a.type)) fail('bad account');
    return {
      id: a.id as string,
      name: (a.name as string).slice(0, 60),
      type: a.type,
      provider: typeof a.provider === 'string' ? a.provider : undefined,
      archived: a.archived === true,
      createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date(0).toISOString(),
    } as Account;
  });
  const ids = new Set(accounts.map((a) => a.id));
  const entries = (o.entries as Record<string, unknown>[]).map((e) => {
    if (
      typeof e.id !== 'string' ||
      typeof e.accountId !== 'string' ||
      !ids.has(e.accountId) ||
      typeof e.date !== 'string' ||
      !isValidIsoDate(e.date) ||
      typeof e.amount !== 'number' ||
      !Number.isInteger(e.amount)
    )
      fail('bad balance entry');
    return {
      id: e.id as string,
      accountId: e.accountId as string,
      date: e.date as string,
      amount: e.amount as number,
      note: typeof e.note === 'string' ? e.note : undefined,
    };
  });
  const s = (o.settings ?? {}) as Record<string, unknown>;
  const settings: Settings = {
    currency: typeof s.currency === 'string' && /^[A-Z]{3}$/.test(s.currency) ? s.currency : 'GBP',
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system',
  };
  return { app: 'networth-tracker', version: 1, exportedAt: String(o.exportedAt ?? ''), settings, accounts, entries };
}
