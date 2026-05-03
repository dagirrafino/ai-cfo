import Link from 'next/link';
import { ArrowRight, ShieldCheck, Zap, Brain } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="container flex flex-col items-center gap-6 py-24 text-center md:py-32">
        <div className="rounded-full border bg-secondary px-4 py-1.5 text-xs font-medium text-secondary-foreground">
          Built for solo founders. Trusted by your future self.
        </div>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-6xl">
          A CFO that actually <span className="text-primary">talks to you</span>, knows your numbers
          cold.
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Connect Stripe, your accounting, and your bank. Ask anything: how long is my runway, can I
          afford to hire, why did margin compress. Real numbers, no hallucinations.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link href="/signup">
              Start free <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/pricing">See pricing</Link>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          14-day trial · No credit card · Cancel anytime
        </p>
      </section>

      {/* Value props */}
      <section className="container grid gap-6 py-16 md:grid-cols-3">
        {VALUE_PROPS.map(({ icon: Icon, title, body }) => (
          <Card key={title}>
            <CardContent className="flex flex-col gap-3 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-sm text-muted-foreground">{body}</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}

const VALUE_PROPS = [
  {
    icon: Brain,
    title: 'Talks like a CFO, computes like a ledger',
    body:
      'Every number comes from your real data through typed financial functions. The AI narrates; it never invents. No hallucinated runway.',
  },
  {
    icon: Zap,
    title: 'Set up in minutes, not days',
    body:
      'Connect Stripe in two clicks. Add your accounting later. Upload a CSV if you have nothing else. Dashboard populates in under 5 minutes.',
  },
  {
    icon: ShieldCheck,
    title: 'Decision support, not advice',
    body:
      'We do not pretend to be your fiduciary. We give you clarity, opinions, and the receipts. You make the call.',
  },
];
