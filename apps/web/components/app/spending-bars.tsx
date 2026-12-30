import Link from 'next/link';
import { type CategoryId, categoryName } from '@/lib/finance/categories';
import { transactionsLink } from '@/lib/finance/insights';
import { money, percent } from '@/lib/finance/money';
import type { Cents, Day } from '@/lib/finance/types';

/** Costs by category, largest first, each a link to its transactions. */
export function SpendingBars({
  items,
  currency,
  period,
  limit = 6,
}: {
  items: { category: CategoryId; amount: Cents }[];
  currency: string;
  period: { start: Day; end: Day };
  limit?: number;
}) {
  if (!items.length)
    return <p className="text-muted-foreground text-[15px]">No costs in this period.</p>;
  const total = items.reduce((sum, i) => sum + i.amount, 0);
  const largest = items[0]?.amount ?? 1;
  const rest = items.slice(limit).reduce((sum, i) => sum + i.amount, 0);
  return (
    <ul className="space-y-1">
      {items.slice(0, limit).map(({ category, amount }) => (
        <li key={category}>
          <Link
            href={transactionsLink({ category, from: period.start, to: period.end })}
            className="hover:bg-muted -mx-2 block rounded-lg px-2 py-1.5"
          >
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate">{categoryName(category)}</span>
              <span className="shrink-0 tabular-nums">
                <span className="text-muted-foreground mr-2.5">{percent(amount / total)}</span>
                <span className="font-medium">{money(amount, currency)}</span>
              </span>
            </span>
            <span className="mt-1.5 block h-1.5">
              <span
                className="bg-series-out block h-full min-w-1 rounded-r-full"
                style={{ width: `${(amount / largest) * 100}%` }}
              />
            </span>
          </Link>
        </li>
      ))}
      {rest > 0 && (
        <li className="text-muted-foreground flex justify-between pt-1.5 text-sm">
          <span>{items.length - limit} smaller</span>
          <span className="tabular-nums">{money(rest, currency)}</span>
        </li>
      )}
    </ul>
  );
}
