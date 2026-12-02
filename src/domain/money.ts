import { DomainError } from './types';

/**
 * Parse user input like "£1,234.56", "1234", "-50.5", "1 234,5" into minor units.
 * Returns null for empty input; throws DomainError for garbage.
 */
export function parseAmount(input: string): number | null {
  const raw = input.trim();
  if (raw === '') return null;
  let s = raw.replace(/[^\d.,\-]/g, '');
  const neg = s.startsWith('-') || /^\(.*\)$/.test(raw);
  s = s.replace(/-/g, '');
  // If the only separator is a comma followed by 1–2 digits at the end, treat it as decimal.
  if (!s.includes('.') && /,\d{1,2}$/.test(s)) s = s.replace(/,(?=\d{1,2}$)/, '.');
  s = s.replace(/,/g, '');
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') {
    throw new DomainError(`"${raw}" is not a valid amount`);
  }
  const value = Math.round(parseFloat(s) * 100);
  if (!Number.isFinite(value) || Math.abs(value) > 1e15) {
    throw new DomainError(`"${raw}" is out of range`);
  }
  return neg ? -value : value;
}

/** Minor units → plain decimal string for editing, e.g. 123456 → "1234.56". */
export const toInputString = (minor: number): string =>
  (minor / 100).toFixed(minor % 100 === 0 ? 0 : 2);
