import type { Cents } from './types';

export const CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'SGD',
  'IDR',
  'AUD',
  'CAD',
  'CHF',
  'JPY',
  'CNY',
  'HKD',
  'INR',
  'MYR',
  'THB',
  'PHP',
  'VND',
  'KRW',
  'NZD',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
  'CZK',
  'BRL',
  'MXN',
  'ZAR',
  'AED',
] as const;

const NO_DECIMALS = new Set(['IDR', 'JPY', 'KRW', 'VND']);
const cache = new Map<string, Intl.NumberFormat>();

function formatter(currency: string, style: 'whole' | 'exact' | 'compact') {
  const key = `${currency}:${style}`;
  let f = cache.get(key);
  if (!f) {
    const digits = style === 'exact' && !NO_DECIMALS.has(currency) ? 2 : 0;
    f = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      ...(style === 'compact'
        ? { notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 }
        : { minimumFractionDigits: digits, maximumFractionDigits: digits }),
    });
    cache.set(key, f);
  }
  return f;
}

/** Rounds away "-$0". */
const major = (cents: Cents, digits: number) => {
  const value = Number((cents / 100).toFixed(digits));
  return value === 0 ? 0 : value;
};

/** "$12,346" */
export const money = (cents: Cents, currency: string) =>
  formatter(currency, 'whole').format(major(cents, 0));
/** "$12,345.67" */
export const moneyExact = (cents: Cents, currency: string) =>
  formatter(currency, 'exact').format(major(cents, NO_DECIMALS.has(currency) ? 0 : 2));
/** "$12.3K" */
export const moneyCompact = (cents: Cents, currency: string) =>
  formatter(currency, 'compact').format(major(cents, 2));
/** "+$1,200" or "-$300" */
export const moneySigned = (cents: Cents, currency: string) =>
  `${major(cents, 0) > 0 ? '+' : ''}${money(cents, currency)}`;

export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** Reads an amount somebody typed, "1,250.50" or "1.250,50". Null when unclear. */
export function parseMoney(text: string): Cents | null {
  const s = text.replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s) || s.lastIndexOf('-') > 0) return null;
  const separator = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  const decimals = separator < 0 ? 0 : s.length - separator - 1;
  const sign = s.startsWith('-') ? -1 : 1;
  const marks = s.replace(/[^.,]/g, '');
  // Three digits after a separator are a thousands group, unless another
  // kind of separator came before it.
  const isGroup = decimals === 3 && (marks.length === 1 || marks[0] === marks[marks.length - 1]);
  const hasDecimals = separator >= 0 && !isGroup;
  const whole = (hasDecimals ? s.slice(0, separator) : s).replace(/\D/g, '');
  const fraction = hasDecimals ? s.slice(separator + 1) : '';
  const value = Math.round(Number(`${whole || '0'}.${fraction || '0'}`) * 100);
  return Number.isSafeInteger(value) ? sign * value || 0 : null;
}
