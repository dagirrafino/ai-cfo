import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Ask } from '@/components/app/ask';

export const metadata: Metadata = { title: 'Ask' };

export default function Page() {
  return (
    <Suspense>
      <Ask />
    </Suspense>
  );
}
