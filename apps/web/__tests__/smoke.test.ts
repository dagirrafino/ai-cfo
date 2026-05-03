import { describe, expect, it } from 'vitest';
import { cn, formatCurrency, formatPercent } from '@/lib/utils';

describe('utils', () => {
  it('cn merges class names', () => {
    expect(cn('a', 'b', false && 'c', 'd')).toBe('a b d');
  });

  it('formatCurrency formats USD', () => {
    expect(formatCurrency(1234)).toBe('$1,234');
  });

  it('formatPercent formats decimals', () => {
    expect(formatPercent(0.123)).toBe('12.3%');
  });
});
