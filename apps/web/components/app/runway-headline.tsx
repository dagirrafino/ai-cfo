import { dayMedium } from '@/lib/finance/dates';
import { formatRunway } from '@/lib/finance/forecast';
import type { Overview } from '@/lib/finance/ledger';
import { money } from '@/lib/finance/money';
import { cn } from '@/lib/utils';

/** The one number the app is about. */
export function RunwayHeadline({ overview, currency }: { overview: Overview; currency: string }) {
  const { runwayState: state, runwayMonths: months, zeroDay, net } = overview;
  const figure =
    state === 'profitable'
      ? money(net, currency)
      : state === 'unknown'
        ? money(net, currency)
        : formatRunway(months);
  const label =
    state === 'profitable'
      ? 'Left over each month'
      : state === 'unknown'
        ? 'Monthly result'
        : 'Runway';
  const text =
    state === 'profitable'
      ? 'You earn more than you spend, so the money is not running out.'
      : state === 'unknown'
        ? 'Add your bank balance to see how long the money lasts.'
        : state === 'empty'
          ? 'The account is empty.'
          : zeroDay
            ? `The money lasts until about ${dayMedium(zeroDay)} if nothing changes.`
            : 'At this pace the money lasts for years.';
  return (
    <div>
      <h2 className="text-muted-foreground text-[15px] font-medium">{label}</h2>
      <p
        className={cn(
          'mt-1 text-5xl font-semibold tracking-tight sm:text-6xl',
          state !== 'profitable' && months !== null && months < 6 && 'text-critical',
        )}
      >
        {figure}
      </p>
      <p className="text-muted-foreground mt-2.5 text-[15px]">{text}</p>
    </div>
  );
}
