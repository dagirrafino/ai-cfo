import Link from 'next/link';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center justify-items-center px-6 text-center">
      <Logo />
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="text-muted-foreground mt-2">The address may be old or mistyped.</p>
      <Button asChild className="mt-6">
        <Link href="/dashboard">Open the app</Link>
      </Button>
    </main>
  );
}
