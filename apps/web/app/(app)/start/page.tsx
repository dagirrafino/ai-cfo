import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Start } from '@/components/app/start';

export const metadata: Metadata = { title: 'Get started' };

export default function Page() {
  return (
    <Suspense>
      <Start />
    </Suspense>
  );
}
