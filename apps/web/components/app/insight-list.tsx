import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import type { Insight, Severity } from '@/lib/finance/insights';
import { cn } from '@/lib/utils';

const STYLE: Record<Severity, { icon: typeof Info; color: string; label: string }> = {
  critical: { icon: CircleAlert, color: 'text-critical', label: 'Urgent' },
  warning: { icon: TriangleAlert, color: 'text-warning', label: 'Attention' },
  good: { icon: CircleCheck, color: 'text-good', label: 'Good' },
  info: { icon: Info, color: 'text-muted-foreground', label: 'Note' },
};

/** With `plain` there are no links, for places outside the app. */
export function InsightList({ insights, plain }: { insights: Insight[]; plain?: boolean }) {
  if (!insights.length) {
    return (
      <p className="text-muted-foreground text-[15px]">
        Nothing stands out. Everything looks like it usually does.
      </p>
    );
  }
  return (
    <ul className="space-y-5">
      {insights.map(({ id, severity, title, detail, href, action }) => {
        const { icon: Icon, color, label } = STYLE[severity];
        return (
          <li key={id} className="flex gap-3">
            <Icon className={cn('mt-0.5 size-5 shrink-0', color)} aria-label={label} />
            <div className="min-w-0">
              <h3 className="text-[15px] font-medium leading-snug">{title}</h3>
              <p className="text-muted-foreground mt-0.5 text-sm">{detail}</p>
              {!plain && (
                <Link
                  href={href}
                  className="no-print text-primary mt-1 inline-block py-0.5 text-sm font-medium underline-offset-4 hover:underline"
                >
                  {action}
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
