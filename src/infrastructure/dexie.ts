import Dexie, { type Table } from 'dexie';
import type { AccountRepository, BalanceRepository, SettingsRepository, UnitOfWork } from '../application/ports';
import type { Account, BalanceEntry, Settings } from '../domain/types';
import { DEFAULT_SETTINGS } from '../domain/types';

interface KV {
  key: string;
  value: unknown;
}

/** IndexedDB schema. Bump the version and add an upgrade() for any schema change. */
export class FinanceDb extends Dexie {
  accounts!: Table<Account, string>;
  entries!: Table<BalanceEntry, string>;
  kv!: Table<KV, string>;

  constructor(name = 'networth-tracker') {
    super(name);
    this.version(1).stores({
      accounts: 'id, type, createdAt',
      entries: 'id, accountId, date, &[accountId+date]',
      kv: 'key',
    });
  }
}

export class DexieAccountRepository implements AccountRepository {
  constructor(private readonly db: FinanceDb) {}
  list() {
    return this.db.accounts.orderBy('createdAt').toArray();
  }
  get(id: string) {
    return this.db.accounts.get(id);
  }
  async save(a: Account) {
    await this.db.accounts.put(a);
  }
  async delete(id: string) {
    await this.db.accounts.delete(id);
  }
}

export class DexieBalanceRepository implements BalanceRepository {
  constructor(private readonly db: FinanceDb) {}
  list() {
    return this.db.entries.orderBy('date').toArray();
  }
  async listForAccount(accountId: string) {
    const list = await this.db.entries.where('accountId').equals(accountId).toArray();
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }
  findByAccountAndDate(accountId: string, date: string) {
    return this.db.entries.where('[accountId+date]').equals([accountId, date]).first();
  }
  async saveMany(entries: BalanceEntry[]) {
    await this.db.entries.bulkPut(entries);
  }
  async delete(id: string) {
    await this.db.entries.delete(id);
  }
  async deleteForAccount(accountId: string) {
    await this.db.entries.where('accountId').equals(accountId).delete();
  }
}

export class DexieSettingsRepository implements SettingsRepository {
  constructor(private readonly db: FinanceDb) {}
  async get(): Promise<Settings> {
    const row = await this.db.kv.get('settings');
    return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) };
  }
  async save(settings: Settings) {
    await this.db.kv.put({ key: 'settings', value: settings });
  }
}

export class DexieUnitOfWork implements UnitOfWork {
  constructor(private readonly db: FinanceDb) {}
  run<T>(work: () => Promise<T>): Promise<T> {
    return this.db.transaction('rw', this.db.accounts, this.db.entries, this.db.kv, work);
  }
}
