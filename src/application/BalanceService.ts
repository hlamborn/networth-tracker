import { isValidIsoDate } from '../domain/dates';
import type { BalanceEntry } from '../domain/types';
import { DomainError } from '../domain/types';
import type { AccountRepository, BalanceRepository, ChangeNotifier, IdGenerator, UnitOfWork } from './ports';

export interface BalanceInput {
  accountId: string;
  date: string;
  amount: number;
  note?: string;
}

/** Use cases for recording balance snapshots. Enforces one entry per account per date. */
export class BalanceService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly balances: BalanceRepository,
    private readonly uow: UnitOfWork,
    private readonly newId: IdGenerator,
    private readonly notifier: ChangeNotifier,
  ) {}

  list(): Promise<BalanceEntry[]> {
    return this.balances.list();
  }

  listForAccount(accountId: string): Promise<BalanceEntry[]> {
    return this.balances.listForAccount(accountId);
  }

  record(input: BalanceInput): Promise<BalanceEntry[]> {
    return this.recordMany([input]);
  }

  /**
   * Record several snapshots atomically (the monthly "update all" flow).
   * An existing entry for the same account+date is overwritten, not duplicated.
   */
  async recordMany(inputs: BalanceInput[]): Promise<BalanceEntry[]> {
    if (inputs.length === 0) return [];
    const known = new Set((await this.accounts.list()).map((a) => a.id));
    for (const i of inputs) {
      if (!known.has(i.accountId)) throw new DomainError('Account not found');
      if (!isValidIsoDate(i.date)) throw new DomainError('Enter a valid date');
      if (!Number.isInteger(i.amount)) throw new DomainError('Amount must be a whole number of minor units');
    }
    const saved = await this.uow.run(async () => {
      const out: BalanceEntry[] = [];
      for (const i of inputs) {
        const existing = await this.balances.findByAccountAndDate(i.accountId, i.date);
        out.push({
          id: existing?.id ?? this.newId(),
          accountId: i.accountId,
          date: i.date,
          amount: i.amount,
          note: i.note?.trim() || undefined,
        });
      }
      await this.balances.saveMany(out);
      return out;
    });
    this.notifier.notify();
    return saved;
  }

  /** Edit an entry, allowing its date to move (merging into any entry already on that date). */
  async update(entryId: string, input: BalanceInput): Promise<void> {
    await this.uow.run(async () => {
      const clash = await this.balances.findByAccountAndDate(input.accountId, input.date);
      if (clash && clash.id !== entryId) await this.balances.delete(clash.id);
      if (!isValidIsoDate(input.date)) throw new DomainError('Enter a valid date');
      await this.balances.saveMany([
        { id: entryId, accountId: input.accountId, date: input.date, amount: input.amount, note: input.note?.trim() || undefined },
      ]);
    });
    this.notifier.notify();
  }

  async delete(entryId: string): Promise<void> {
    await this.balances.delete(entryId);
    this.notifier.notify();
  }
}
