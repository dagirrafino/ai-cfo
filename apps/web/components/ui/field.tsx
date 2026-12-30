import { cn } from '@/lib/utils';

const control =
  'w-full rounded-lg border bg-card text-sm text-foreground placeholder:text-muted-foreground/70 disabled:opacity-60 aria-[invalid=true]:border-destructive';

export const Input = ({ className, ...props }: React.ComponentProps<'input'>) => (
  <input className={cn(control, 'h-10 px-3', className)} {...props} />
);

export const Textarea = ({ className, ...props }: React.ComponentProps<'textarea'>) => (
  <textarea className={cn(control, 'min-h-20 px-3 py-2.5', className)} {...props} />
);

export const Select = ({ className, ...props }: React.ComponentProps<'select'>) => (
  <select className={cn(control, 'h-10 cursor-pointer px-2.5', className)} {...props} />
);

/** A label around its control, so that they always belong together. */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="block text-sm font-medium">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="text-destructive block text-[13px]">
          {error}
        </span>
      ) : hint ? (
        <span className="text-muted-foreground block text-[13px]">{hint}</span>
      ) : null}
    </label>
  );
}
