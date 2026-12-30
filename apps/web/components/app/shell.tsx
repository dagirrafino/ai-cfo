'use client';

import { Menu, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { Toaster } from 'sonner';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { CommandMenu } from './command-menu';
import { PAGES } from './navigation';
import { useStore } from './workspace';

const TABS = ['/dashboard', '/transactions', '/ask', '/scenarios'];

/** Everything around a page: navigation, search and loading states. */
export function Shell({ children }: { children: React.ReactNode }) {
  const { state } = useStore();
  const path = usePathname();
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const isStart = path === '/start';

  useEffect(() => {
    if (state.status === 'empty' && !isStart) router.replace('/start');
  }, [state.status, isStart, router]);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    const open = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch((s) => !s);
      }
    };
    window.addEventListener('keydown', open);
    return () => window.removeEventListener('keydown', open);
  }, []);

  const toaster = (
    <Toaster
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="top-center"
      toastOptions={{ className: 'font-sans' }}
    />
  );

  if (state.status === 'error') {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md place-content-center px-6 text-center">
        <h1 className="text-xl font-semibold">Your data can&apos;t be opened</h1>
        <p className="text-muted-foreground mt-2">{state.message}</p>
        <Button className="mx-auto mt-6" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </main>
    );
  }
  if (isStart) {
    return (
      <>
        {state.status === 'loading' ? <Loading /> : children}
        {toaster}
      </>
    );
  }

  const workspace = state.status === 'ready' ? state.workspace : null;
  return (
    <div className="lg:pl-60 print:pl-0">
      <a
        href="#content"
        className="bg-card sr-only z-50 rounded-lg px-4 py-2 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className="no-print bg-ink text-ink-foreground fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto lg:flex">
        <Link href="/dashboard" className="px-5 pb-5 pt-6">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setSearch(true)}
          className="bg-ink-hover text-ink-muted hover:text-ink-foreground mx-3 mb-4 flex h-9 items-center gap-2 rounded-lg px-3 text-[13px]"
        >
          <Search className="size-4" /> Search or ask
          <kbd className="ml-auto font-sans text-[11px]">Ctrl K</kbd>
        </button>
        <nav aria-label="Main" className="flex-1 space-y-0.5 px-3">
          {PAGES.map((p) => (
            <NavLink key={p.href} page={p} active={path.startsWith(p.href)} />
          ))}
        </nav>
        {workspace && (
          <div className="bg-ink-hover m-3 rounded-xl p-3.5">
            <p className="truncate text-sm font-medium">{workspace.company.name}</p>
            <p className="text-ink-muted mt-0.5 text-[12px]">Stored in this browser only</p>
          </div>
        )}
      </aside>

      <header className="no-print bg-ink text-ink-foreground sticky top-0 z-30 flex h-14 items-center justify-between px-4 lg:hidden">
        <Link href="/dashboard">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setSearch(true)}
          aria-label="Search or ask"
          className="-mr-2 p-2.5"
        >
          <Search className="size-5" />
        </button>
      </header>

      {workspace?.isSample && (
        <div className="no-print bg-accent flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b px-4 py-2.5 text-sm">
          <span>You&apos;re looking at an example company.</span>
          <Link href="/start" className="font-semibold underline underline-offset-4">
            Use my own numbers
          </Link>
        </div>
      )}

      <main
        id="content"
        className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-8 sm:pt-9 lg:pb-16 print:max-w-none print:p-0"
      >
        {workspace ? children : <Loading />}
      </main>

      <nav
        aria-label="Main"
        className="no-print bg-card fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {PAGES.filter((p) => TABS.includes(p.href))
          .sort((a, b) => TABS.indexOf(a.href) - TABS.indexOf(b.href))
          .map(({ href, name, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={path.startsWith(href) ? 'page' : undefined}
              className="text-muted-foreground aria-[current=page]:text-primary flex h-16 flex-col items-center justify-center gap-1 text-[11px] aria-[current=page]:font-semibold"
            >
              <Icon className="size-5" />
              {name}
            </Link>
          ))}
        <button
          type="button"
          onClick={() => setMenu(true)}
          className={cn(
            'text-muted-foreground flex h-16 flex-col items-center justify-center gap-1 text-[11px]',
            !TABS.some((t) => path.startsWith(t)) && 'text-primary font-semibold',
          )}
        >
          <Menu className="size-5" />
          More
        </button>
      </nav>

      <Dialog open={menu} onClose={() => setMenu(false)} title={workspace?.company.name ?? 'Menu'}>
        <nav aria-label="More pages" className="-mx-2 grid gap-0.5">
          {PAGES.filter((p) => !TABS.includes(p.href)).map(({ href, name, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenu(false)}
              aria-current={path.startsWith(href) ? 'page' : undefined}
              className="hover:bg-muted aria-[current=page]:bg-accent flex h-12 items-center gap-3 rounded-lg px-3 text-[15px] aria-[current=page]:font-medium"
            >
              <Icon className="text-muted-foreground size-5" />
              {name}
            </Link>
          ))}
        </nav>
      </Dialog>
      <CommandMenu open={search} onClose={() => setSearch(false)} />
      {toaster}
    </div>
  );
}

function NavLink({
  page: { href, name, icon: Icon },
  active,
}: {
  page: (typeof PAGES)[number];
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className="text-ink-muted hover:bg-ink-hover hover:text-ink-foreground aria-[current=page]:bg-ink-hover aria-[current=page]:text-ink-foreground flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors aria-[current=page]:font-medium"
    >
      <Icon className="size-[18px]" />
      {name}
    </Link>
  );
}

const Loading = () => (
  <div role="status" aria-label="Loading" className="animate-pulse space-y-6 p-1">
    <div className="bg-muted h-8 w-48 rounded-lg" />
    <div className="bg-muted h-72 rounded-2xl" />
    <div className="grid gap-6 md:grid-cols-2">
      <div className="bg-muted h-48 rounded-2xl" />
      <div className="bg-muted h-48 rounded-2xl" />
    </div>
  </div>
);
