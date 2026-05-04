import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SideBar } from '@/components/shared/side-bar';
import { MobileNav } from '@/components/shared/mobile-nav';
import { ThemeToggle } from '@/components/shared/theme-toggle';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen">
      <SideBar />
      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b px-6">
          <div className="text-sm text-muted-foreground">{user.email}</div>
          <ThemeToggle />
        </header>
        {/* pb-16 on mobile so content isn't hidden behind the bottom nav */}
        <main className="flex-1 p-6 pb-20 md:pb-6">{children}</main>
      </div>
      <MobileNav />
    </div>
  );
}
