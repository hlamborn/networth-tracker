import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createServices, type Services } from '../src/container';
import { DexieAccountRepository, DexieBalanceRepository, DexieSettingsRepository, DexieUnitOfWork, FinanceDb } from '../src/infrastructure/dexie';
import { MemoryAccountRepository, MemoryBalanceRepository, MemorySettingsRepository, PassthroughUnitOfWork } from '../src/infrastructure/memory';

let n = 0;
const clock = { today: () => '2026-04-15', nowIso: () => `2026-04-15T00:00:${String(n++).padStart(2, '0')}Z` };
const ids = () => {
  let i = 0;
  return () => `id-${++i}`;
};

const adapters: Record<string, () => Services> = {
  memory: () =>
    createServices({
      accounts: new MemoryAccountRepository(),
      balances: new MemoryBalanceRepository(),
      settings: new MemorySettingsRepository(),
      uow: new PassthroughUnitOfWork(),
      clock,
      newId: ids(),
    }),
  indexeddb: () => {
    const db = new FinanceDb(`test-${Math.random()}`);
    return createServices({
      accounts: new DexieAccountRepository(db),
      balances: new DexieBalanceRepository(db),
      settings: new DexieSettingsRepository(db),
      uow: new DexieUnitOfWork(db),
      clock,
      newId: ids(),
    });
  },
};

// The same behavioural suite runs against every adapter (Liskov substitution in practice).
describe.each(Object.keys(adapters))('services with %s adapter', (name) => {
  let s: Services;
  beforeEach(() => {
    s = adapters[name]();
  });

  it('creates accounts and validates input', async () => {
    const a = await s.accounts.create({ name: '  ISA ', type: 'stocks', provider: '' });
    expect(a.name).toBe('ISA');
    expect(a.provider).toBeUndefined();
    await expect(s.accounts.create({ name: 'isa', type: 'cash' })).rejects.toThrow(/already exists/);
    await expect(s.accounts.create({ name: '', type: 'cash' })).rejects.toThrow(/name/);
  });

  it('upserts one balance per account per date', async () => {
    const a = await s.accounts.create({ name: 'Cash', type: 'cash' });
    await s.balances.record({ accountId: a.id, date: '2026-04-01', amount: 100 });
    await s.balances.record({ accountId: a.id, date: '2026-04-01', amount: 250 });
    const list = await s.balances.listForAccount(a.id);
    expect(list).toHaveLength(1);
    expect(list[0].amount).toBe(250);
  });

  it('records many atomically and rejects unknown accounts', async () => {
    const a = await s.accounts.create({ name: 'A', type: 'cash' });
    const b = await s.accounts.create({ name: 'B', type: 'pension' });
    await s.balances.recordMany([
      { accountId: a.id, date: '2026-03-31', amount: 1 },
      { accountId: b.id, date: '2026-03-31', amount: 2 },
    ]);
    expect(await s.balances.list()).toHaveLength(2);
    await expect(s.balances.recordMany([{ accountId: 'nope', date: '2026-03-31', amount: 1 }])).rejects.toThrow();
    await expect(s.balances.record({ accountId: a.id, date: '2026-02-30', amount: 1 })).rejects.toThrow(/date/);
  });

  it('moving an entry onto an existing date merges them', async () => {
    const a = await s.accounts.create({ name: 'A', type: 'cash' });
    const [first] = await s.balances.record({ accountId: a.id, date: '2026-03-01', amount: 1 });
    await s.balances.record({ accountId: a.id, date: '2026-03-02', amount: 2 });
    await s.balances.update(first.id, { accountId: a.id, date: '2026-03-02', amount: 9 });
    const list = await s.balances.listForAccount(a.id);
    expect(list.map((e) => [e.date, e.amount])).toEqual([['2026-03-02', 9]]);
  });

  it('deleting an account cascades to its balances', async () => {
    const a = await s.accounts.create({ name: 'A', type: 'cash' });
    const b = await s.accounts.create({ name: 'B', type: 'cash' });
    await s.balances.record({ accountId: a.id, date: '2026-03-01', amount: 1 });
    await s.balances.record({ accountId: b.id, date: '2026-03-01', amount: 1 });
    await s.accounts.delete(a.id);
    expect((await s.balances.list()).map((e) => e.accountId)).toEqual([b.id]);
  });

  it('round-trips a backup and rejects bad files', async () => {
    const a = await s.accounts.create({ name: 'A', type: 'cash' });
    await s.balances.record({ accountId: a.id, date: '2026-03-01', amount: 42 });
    await s.settings.update({ currency: 'EUR' });
    const backup = JSON.parse(JSON.stringify(await s.backup.export()));
    await s.backup.clearAll();
    expect(await s.accounts.list()).toEqual([]);
    expect(await s.backup.import(backup)).toEqual({ accounts: 1, entries: 1 });
    expect((await s.balances.list())[0].amount).toBe(42);
    expect((await s.settings.get()).currency).toBe('EUR');
    await expect(s.backup.import({ hello: 1 })).rejects.toThrow(/valid backup/);
  });

  it('notifies observers on every write', async () => {
    let hits = 0;
    s.notifier.subscribe(() => hits++);
    const a = await s.accounts.create({ name: 'A', type: 'cash' });
    await s.balances.record({ accountId: a.id, date: '2026-03-01', amount: 1 });
    await s.accounts.setArchived(a.id, true);
    expect(hits).toBe(3);
  });
});
