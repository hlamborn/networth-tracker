import { addMonths, endOfMonth, monthOf } from '../domain/dates';
import type { AccountType } from '../domain/types';
import type { Services } from '../container';

/** Seeds ~2 years of plausible monthly data so the app can be explored. */
export async function loadDemoData(s: Services): Promise<void> {
  const defs: { name: string; type: AccountType; provider?: string; start: number; drift: number; vol: number; contrib: number }[] = [
    { name: 'Current account', type: 'cash', provider: 'Monzo', start: 2400, drift: 0, vol: 600, contrib: 0 },
    { name: 'Easy access saver', type: 'cash', provider: 'Chase', start: 8000, drift: 0.003, vol: 0, contrib: 250 },
    { name: 'Stocks & Shares ISA', type: 'stocks', provider: 'Vanguard', start: 14000, drift: 0.006, vol: 0.03, contrib: 500 },
    { name: 'Workplace pension', type: 'pension', provider: 'Aviva', start: 31000, drift: 0.005, vol: 0.025, contrib: 420 },
    { name: 'SIPP', type: 'pension', provider: 'AJ Bell', start: 6000, drift: 0.005, vol: 0.03, contrib: 100 },
  ];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const thisMonth = monthOf(s.clock.today());
  const months = 24;
  for (const d of defs) {
    const acc = await s.accounts.create({ name: d.name, type: d.type, provider: d.provider });
    let v = d.start;
    const inputs = [];
    for (let i = months; i >= 0; i--) {
      const m = addMonths(thisMonth, -i);
      if (d.type === 'cash' && d.vol > 1) v = d.start + (rand() - 0.5) * 2 * d.vol;
      else v = v * (1 + d.drift + (rand() - 0.5) * 2 * d.vol) + d.contrib;
      const date = i === 0 ? s.clock.today() : endOfMonth(m);
      inputs.push({ accountId: acc.id, date, amount: Math.round(v * 100) });
    }
    await s.balances.recordMany(inputs);
  }
}
