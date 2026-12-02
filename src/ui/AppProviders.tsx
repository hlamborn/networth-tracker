import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import type { Services } from '../container';
import type { Account, AccountType, BalanceEntry, Settings } from '../domain/types';
import { ACCOUNT_TYPES, DEFAULT_SETTINGS } from '../domain/types';
import { createFormatter, type Formatter } from './format';

/* ---------- Services (dependency injection) ---------- */

const ServicesCtx = createContext<Services | null>(null);
export const useServices = (): Services => {
  const s = useContext(ServicesCtx);
  if (!s) throw new Error('ServicesProvider missing');
  return s;
};

/* ---------- Read model: one shared, always-fresh snapshot ---------- */

export interface AppData {
  ready: boolean;
  accounts: Account[];
  entries: BalanceEntry[];
  settings: Settings;
  today: string;
}

const DataCtx = createContext<AppData | null>(null);
export const useData = (): AppData => {
  const d = useContext(DataCtx);
  if (!d) throw new Error('DataProvider missing');
  return d;
};

/* ---------- Theme & chart colours ---------- */

export interface ChartColors {
  series: string[];
  other: string;
  surface: string;
  grid: string;
  axis: string;
  text: string;
  textSecondary: string;
}

interface ThemeValue {
  colors: ChartColors;
  fmt: Formatter;
  typeColor: (t: AccountType) => string;
  accountColor: (accountId: string) => string;
}

const ThemeCtx = createContext<ThemeValue | null>(null);
export const useTheme = (): ThemeValue => {
  const t = useContext(ThemeCtx);
  if (!t) throw new Error('ThemeProvider missing');
  return t;
};

/** Accounts beyond this many fold into "Other accounts" in multi-series charts. */
export const MAX_ACCOUNT_SERIES = 7;

function readColors(): ChartColors {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return {
    series: Array.from({ length: 8 }, (_, i) => v(`--series-${i + 1}`)),
    other: v('--series-other'),
    surface: v('--surface'),
    grid: v('--grid'),
    axis: v('--axis'),
    text: v('--text'),
    textSecondary: v('--text-2'),
  };
}

export function AppProviders({ services, children }: { services: Services; children: ReactNode }) {
  const [data, setData] = useState<AppData>({
    ready: false,
    accounts: [],
    entries: [],
    settings: DEFAULT_SETTINGS,
    today: services.clock.today(),
  });

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [accounts, entries, settings] = await Promise.all([
        services.accounts.list(),
        services.balances.list(),
        services.settings.get(),
      ]);
      if (alive) setData({ ready: true, accounts, entries, settings, today: services.clock.today() });
    };
    void load();
    const unsub = services.notifier.subscribe(() => void load());
    // Roll "today" over if the app is left open past midnight / resumed later.
    const onVisible = () => document.visibilityState === 'visible' && void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      unsub();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [services]);

  // Apply theme, then read the resolved colour tokens for charts.
  const [colors, setColors] = useState<ChartColors>(() => readColors());
  const theme = data.settings.theme;
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    const apply = () => {
      const c = readColors();
      setColors(c);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  const themeValue = useMemo<ThemeValue>(() => {
    const fmt = createFormatter(data.settings.currency);
    const typeIdx = new Map(ACCOUNT_TYPES.map((t, i) => [t.id, i]));
    // Colour follows the entity: slot by stable creation order, never by rank.
    const accIdx = new Map(data.accounts.map((a, i) => [a.id, i]));
    return {
      colors,
      fmt,
      typeColor: (t) => colors.series[typeIdx.get(t) ?? 0],
      accountColor: (id) => {
        const i = accIdx.get(id) ?? 99;
        return i < MAX_ACCOUNT_SERIES ? colors.series[i] : colors.other;
      },
    };
  }, [colors, data.settings.currency, data.accounts]);

  return (
    <ServicesCtx.Provider value={services}>
      <DataCtx.Provider value={data}>
        <ThemeCtx.Provider value={themeValue}>{children}</ThemeCtx.Provider>
      </DataCtx.Provider>
    </ServicesCtx.Provider>
  );
}
