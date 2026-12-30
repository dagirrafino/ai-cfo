import Link from 'next/link';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';

const SOURCE = 'https://github.com/dagirrafino/ai-cfo';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" aria-label="AI CFO home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <Link
            href="/privacy"
            className="text-muted-foreground hover:text-foreground rounded-lg px-3 py-2"
          >
            Privacy
          </Link>
          <a
            href={SOURCE}
            className="text-muted-foreground hover:text-foreground hidden rounded-lg px-3 py-2 sm:block"
          >
            Source code
          </a>
          <Button asChild>
            <Link href="/dashboard">Open the app</Link>
          </Button>
        </nav>
      </header>
      {children}
      <footer className="text-muted-foreground mx-auto flex max-w-6xl flex-wrap justify-between gap-x-8 gap-y-3 px-5 py-10 text-sm sm:px-8">
        <p>Made by Niko Serafino</p>
        <p className="flex gap-6">
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <a href={SOURCE} className="hover:text-foreground">
            Source code
          </a>
          <a href="mailto:contact.serafino@proton.me" className="hover:text-foreground">
            Contact
          </a>
        </p>
      </footer>
    </>
  );
}
