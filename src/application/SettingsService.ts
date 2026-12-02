import type { Settings } from '../domain/types';
import { DomainError } from '../domain/types';
import type { ChangeNotifier, SettingsRepository } from './ports';

export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly notifier: ChangeNotifier,
  ) {}

  get(): Promise<Settings> {
    return this.repo.get();
  }

  async update(patch: Partial<Settings>): Promise<Settings> {
    const next = { ...(await this.repo.get()), ...patch };
    if (!/^[A-Z]{3}$/.test(next.currency)) throw new DomainError('Unknown currency');
    await this.repo.save(next);
    this.notifier.notify();
    return next;
  }
}
