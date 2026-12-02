import type { AccountRepository, BalanceRepository, SettingsRepository, UnitOfWork } from '../application/ports';
import type { Account, BalanceEntry, Settings } from '../domain/types';
import { DEFAULT_SETTINGS } from '../domain/types';

/** In-memory adapters: used by tests, and proof that the ports are storage-agnostic. */
export class MemoryAccountRepository implements AccountRepository {
  rows = new Map<string, Account>();
  async list() {
    return [...this.rows.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async get(id: string) {
    return this.rows.get(id);
  }
  async save(a: Account) {
    this.rows.set(a.id, { ...a });
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
}

export class MemoryBalanceRepository implements BalanceRepository {
  rows = new Map<string, BalanceEntry>();
  async list() {
    return [...this.rows.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  async listForAccount(accountId: string) {
    return (await this.list()).filter((e) => e.accountId === accountId);
  }
  async findByAccountAndDate(accountId: string, date: string) {
    return [...this.rows.values()].find((e) => e.accountId === accountId && e.date === date);
  }
  async saveMany(entries: BalanceEntry[]) {
    entries.forEach((e) => this.rows.set(e.id, { ...e }));
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
  async deleteForAccount(accountId: string) {
    for (const [id, e] of this.rows) if (e.accountId === accountId) this.rows.delete(id);
  }
}

export class MemorySettingsRepository implements SettingsRepository {
  value: Settings = { ...DEFAULT_SETTINGS };
  async get() {
    return { ...this.value };
  }
  async save(s: Settings) {
    this.value = { ...s };
  }
}

export class PassthroughUnitOfWork implements UnitOfWork {
  run<T>(work: () => Promise<T>) {
    return work();
  }
}
