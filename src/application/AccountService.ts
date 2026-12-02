import type { Account, AccountType } from '../domain/types';
import { DomainError, isAccountType } from '../domain/types';
import type { AccountRepository, BalanceRepository, ChangeNotifier, Clock, IdGenerator, UnitOfWork } from './ports';

export interface AccountInput {
  name: string;
  type: AccountType;
  provider?: string;
}

/** Use cases for managing accounts. Single responsibility: account lifecycle. */
export class AccountService {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly balances: BalanceRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly newId: IdGenerator,
    private readonly notifier: ChangeNotifier,
  ) {}

  list(): Promise<Account[]> {
    return this.accounts.list();
  }

  async create(input: AccountInput): Promise<Account> {
    const clean = await this.validate(input);
    const account: Account = { id: this.newId(), ...clean, archived: false, createdAt: this.clock.nowIso() };
    await this.accounts.save(account);
    this.notifier.notify();
    return account;
  }

  async update(id: string, input: AccountInput & { archived?: boolean }): Promise<Account> {
    const existing = await this.require(id);
    const clean = await this.validate(input, id);
    const updated: Account = { ...existing, ...clean, archived: input.archived ?? existing.archived };
    await this.accounts.save(updated);
    this.notifier.notify();
    return updated;
  }

  async setArchived(id: string, archived: boolean): Promise<void> {
    const existing = await this.require(id);
    await this.accounts.save({ ...existing, archived });
    this.notifier.notify();
  }

  /** Deletes the account and its entire balance history. */
  async delete(id: string): Promise<void> {
    await this.uow.run(async () => {
      await this.balances.deleteForAccount(id);
      await this.accounts.delete(id);
    });
    this.notifier.notify();
  }

  private async require(id: string): Promise<Account> {
    const a = await this.accounts.get(id);
    if (!a) throw new DomainError('Account not found');
    return a;
  }

  private async validate(input: AccountInput, selfId?: string): Promise<AccountInput> {
    const name = input.name.trim();
    if (!name) throw new DomainError('Give the account a name');
    if (name.length > 60) throw new DomainError('Name must be 60 characters or fewer');
    if (!isAccountType(input.type)) throw new DomainError('Choose an account type');
    const all = await this.accounts.list();
    if (all.some((a) => a.id !== selfId && a.name.toLowerCase() === name.toLowerCase())) {
      throw new DomainError(`An account called "${name}" already exists`);
    }
    const provider = input.provider?.trim() || undefined;
    return { name, type: input.type, provider };
  }
}
