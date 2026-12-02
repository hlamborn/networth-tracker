import { AccountService } from './application/AccountService';
import { BackupService } from './application/BackupService';
import { BalanceService } from './application/BalanceService';
import type { AccountRepository, BalanceRepository, Clock, IdGenerator, SettingsRepository, UnitOfWork } from './application/ports';
import { ChangeNotifier } from './application/ports';
import { SettingsService } from './application/SettingsService';

export interface Infrastructure {
  accounts: AccountRepository;
  balances: BalanceRepository;
  settings: SettingsRepository;
  uow: UnitOfWork;
  clock: Clock;
  newId: IdGenerator;
}

export interface Services {
  accounts: AccountService;
  balances: BalanceService;
  backup: BackupService;
  settings: SettingsService;
  notifier: ChangeNotifier;
  clock: Clock;
}

/** Composition root: the only place that wires concrete adapters to services. */
export function createServices(infra: Infrastructure): Services {
  const notifier = new ChangeNotifier();
  return {
    notifier,
    clock: infra.clock,
    accounts: new AccountService(infra.accounts, infra.balances, infra.uow, infra.clock, infra.newId, notifier),
    balances: new BalanceService(infra.accounts, infra.balances, infra.uow, infra.newId, notifier),
    backup: new BackupService(infra.accounts, infra.balances, infra.settings, infra.uow, infra.clock, notifier),
    settings: new SettingsService(infra.settings, notifier),
  };
}
