import { cn } from '@/lib/utils';

/** A balance that dips and then recovers. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-7', className)}>
      <rect width="32" height="32" rx="8" fill="#8fe3b8" />
      <path
        d="M7 11.5 12.5 19l4.5-4 8 -5.5"
        fill="none"
        stroke="#0c2219"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7 24.5h18" stroke="#0c2219" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export const Logo = ({ className }: { className?: string }) => (
  <span
    className={cn(
      'inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight',
      className,
    )}
  >
    <LogoMark />
    AI CFO
  </span>
);
