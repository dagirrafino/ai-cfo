import type { Metadata } from 'next';
import { Decisions } from '@/components/app/decisions';

export const metadata: Metadata = { title: 'Decisions' };

export default function Page() {
  return <Decisions />;
}
