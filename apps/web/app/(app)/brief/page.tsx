import type { Metadata } from 'next';
import { WeeklyBrief } from '@/components/app/weekly-brief';

export const metadata: Metadata = { title: 'Weekly brief' };

export default function Page() {
  return <WeeklyBrief />;
}
