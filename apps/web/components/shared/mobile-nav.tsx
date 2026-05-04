'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquare,
  Receipt,
  TrendingUp,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { label: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Txns', href: '/transactions', icon: Receipt },
  { label: 'Chat', href: '/chat', icon: MessageSquare },
  { label: 'P&L', href: '/pl', icon: TrendingUp },
  { label: 'Settings', href: '/settings/integrations', icon: Settings },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 border-t bg-background md:hidden">
      <ul className="flex h-16">
        {TABS.map(({ label, href, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                  active
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
