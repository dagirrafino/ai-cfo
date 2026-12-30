import type { Metadata, Viewport } from 'next';
import { Figtree } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import './globals.css';

const sans = Figtree({ subsets: ['latin', 'latin-ext'], variable: '--font-sans', display: 'swap' });

const description =
  'Runway, burn and profit from a bank statement, with answers to your questions. Calculated in your own browser.';

export const metadata: Metadata = {
  metadataBase: new URL('https://ai-cfo-web-indol.vercel.app'),
  title: { default: 'AI CFO: know how long your money lasts', template: '%s · AI CFO' },
  description,
  openGraph: { title: 'AI CFO', description, type: 'website' },
  appleWebApp: { title: 'AI CFO', capable: true, statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f8f6' },
    { media: '(prefers-color-scheme: dark)', color: '#0c1310' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={sans.variable}>
      <body className="min-h-dvh font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
