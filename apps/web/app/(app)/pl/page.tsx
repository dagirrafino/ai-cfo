import type { Metadata } from 'next';
import { ProfitAndLoss } from '@/components/app/profit-and-loss';

export const metadata: Metadata = { title: 'Profit and loss' };

export default function Page() {
  return <ProfitAndLoss />;
}
