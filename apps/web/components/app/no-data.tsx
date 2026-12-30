import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/layout';

export const NoData = () => (
  <EmptyState
    title="Start with a bank statement"
    action={
      <Button asChild>
        <Link href="/import">Import a statement</Link>
      </Button>
    }
  >
    Download a CSV file from your online bank and drop it in. Everything on this page is worked out
    from it.
  </EmptyState>
);
