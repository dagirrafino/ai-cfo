'use client';

import { Button } from '@/components/ui/button';

export default function ErrorPage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center justify-items-center px-6 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-muted-foreground mt-2">Your data is still stored in this browser.</p>
      <div className="mt-6 flex gap-2">
        <Button onClick={() => window.location.reload()}>Try again</Button>
        <Button asChild variant="outline">
          <a href="/settings#backup">Make a backup</a>
        </Button>
      </div>
    </main>
  );
}
