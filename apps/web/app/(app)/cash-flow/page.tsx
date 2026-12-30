import type { Metadata } from 'next';
import { CashFlow } from '@/components/app/cash-flow';

export const metadata: Metadata = { title: 'Cash flow' };

export default function Page() {
  return <CashFlow />;
}
