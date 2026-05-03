'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquare,
  Receipt,
  TrendingUp,
  Wallet,
  ClipboardCheck,
  GitBranch,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Chat', href: '/chat', icon: MessageSquare },
  { label: 'Transactions', href: '/transactions', icon: Receipt },
  { label: 'P&L', href: '/pl', icon: TrendingUp },
  { label: 'Cash Flow', href: '/cash-flow', icon: Wallet },
  { label: 'Decisions', href: '/decisions', icon: ClipboardCheck },
  { label: 'Scenarios', href: '/scenarios', icon: GitBranch },
  { label: 'Settings', href: '/settings/integrations', icon: Settings },
];

export function SideBar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 border-r bg-background md:block">
      <div className="flex h-16 items-center border-b px-6 font-semibold">
        <Link href="/" className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-md bg-primary" aria-hidden />
          <span>AI CFO</span>
        </Link>
      </div>
      <nav className="flex flex-col gap-1 p-3 text-sm">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 transition-colors',
                active
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
