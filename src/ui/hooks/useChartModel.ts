import { useMemo } from 'react';
import { buildTimeline, sliceRange, type RangeKey } from '../../domain/portfolio';
import { ACCOUNT_TYPES, type Account } from '../../domain/types';
import { MAX_ACCOUNT_SERIES, useData, useTheme } from '../AppProviders';
import type { ChartRow, ChartSeries } from '../components/ValueChart';

export type Breakdown = 'type' | 'account';

/** Adapts domain timeline points into chart rows + series for the chosen breakdown. */
export function useChartModel(range: RangeKey, breakdown: Breakdown) {
  const { accounts, entries, today } = useData();
  const { typeColor, accountColor, colors } = useTheme();
  const timeline = useMemo(() => buildTimeline(accounts, entries, today), [accounts, entries, today]);

  return useMemo(() => {
    const points = sliceRange(timeline, range);
    let series: ChartSeries[];
    let rows: ChartRow[];
    if (breakdown === 'type') {
      const present = ACCOUNT_TYPES.filter((t) => points.some((p) => p.byType[t.id] !== 0));
      series = present.map((t) => ({ key: t.id, label: t.label, color: typeColor(t.id) }));
      rows = points.map((p) => ({ month: p.month, date: p.date, total: p.total, ...p.byType }));
    } else {
      const withData = accounts.filter((a) => points.some((p) => p.byAccount[a.id] !== undefined));
      const ranked: Account[] = accounts.slice(0, MAX_ACCOUNT_SERIES);
      const main = withData.filter((a) => ranked.includes(a));
      const rest = withData.filter((a) => !ranked.includes(a));
      series = main.map((a) => ({ key: a.id, label: a.name, color: accountColor(a.id) }));
      if (rest.length) series.push({ key: '__other', label: `Other accounts (${rest.length})`, color: colors.other });
      rows = points.map((p) => {
        const r: ChartRow = { month: p.month, date: p.date, total: p.total };
        for (const a of main) r[a.id] = p.byAccount[a.id] ?? 0;
        if (rest.length) r.__other = rest.reduce((s, a) => s + (p.byAccount[a.id] ?? 0), 0);
        return r;
      });
    }
    return { rows, series, timeline };
  }, [timeline, range, breakdown, accounts, typeColor, accountColor, colors.other]);
}
