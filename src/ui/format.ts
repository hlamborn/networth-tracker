import type { IsoDate, MonthKey } from '../domain/types';

export interface Formatter {
  currency: string;
  symbol: string;
  money(minor: number, opts?: { signed?: boolean; compact?: boolean; whole?: boolean }): string;
  pct(frac: number, signed?: boolean): string;
  date(iso: IsoDate, style?: 'short' | 'medium' | 'long'): string;
  month(m: MonthKey, style?: 'short' | 'long'): string;
}

const parseIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
};

export function createFormatter(currency: string, locale?: string): Formatter {
  const std = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const whole = new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0, minimumFractionDigits: 0 });
  const compact = new Intl.NumberFormat(locale, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 });
  const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const dShort = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const dMed = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const dLong = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  const mShort = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' });
  const mLong = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  const symbol = std.formatToParts(0).find((p) => p.type === 'currency')?.value ?? currency;

  return {
    currency,
    symbol,
    money(minor, opts = {}) {
      const v = minor / 100;
      const f = opts.compact ? compact : opts.whole ? whole : std;
      const s = f.format(Math.abs(v));
      if (v < 0) return `−${s}`;
      if (opts.signed && v > 0) return `+${s}`;
      return s;
    },
    pct(frac, signed) {
      const s = pct.format(Math.abs(frac));
      if (frac < 0) return `−${s}`;
      return signed && frac > 0 ? `+${s}` : s;
    },
    date(iso, style = 'medium') {
      const d = parseIso(iso);
      return (style === 'short' ? dShort : style === 'long' ? dLong : dMed).format(d);
    },
    month(m, style = 'short') {
      return (style === 'short' ? mShort : mLong).format(parseIso(`${m}-01`));
    },
  };
}

export const CURRENCIES: { code: string; name: string }[] = [
  { code: 'GBP', name: 'British pound' },
  { code: 'EUR', name: 'Euro' },
  { code: 'USD', name: 'US dollar' },
  { code: 'AUD', name: 'Australian dollar' },
  { code: 'CAD', name: 'Canadian dollar' },
  { code: 'NZD', name: 'New Zealand dollar' },
  { code: 'CHF', name: 'Swiss franc' },
  { code: 'SEK', name: 'Swedish krona' },
  { code: 'NOK', name: 'Norwegian krone' },
  { code: 'DKK', name: 'Danish krone' },
  { code: 'INR', name: 'Indian rupee' },
  { code: 'ZAR', name: 'South African rand' },
  { code: 'SGD', name: 'Singapore dollar' },
  { code: 'HKD', name: 'Hong Kong dollar' },
];
