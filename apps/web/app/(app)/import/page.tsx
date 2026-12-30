import type { Metadata } from 'next';
import { Import } from '@/components/app/import';

export const metadata: Metadata = { title: 'Import' };

export default function Page() {
  return <Import />;
}
