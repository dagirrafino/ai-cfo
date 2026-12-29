import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Pricing plans for AI CFO.',
};

const TIERS = [
  {
    name: 'Free',
    price: '$0',
    cadence: '/forever',
    description: 'Try it on your own data.',
    features: ['1 workspace', 'CSV upload', 'Basic dashboard', 'Community support'],
    cta: 'Create account',
    href: '/signup',
  },
  {
    name: 'Starter',
    price: '$29',
    cadence: '/month',
    description: 'Solo founders pre-revenue.',
    features: [
      '1 workspace',
      'Stripe + 1 accounting integration',
      'Ask Your CFO (50 messages/mo)',
      'Weekly digest',
    ],
    cta: 'Create account',
    href: '/signup?plan=starter',
  },
  {
    name: 'Pro',
    price: '$79',
    cadence: '/month',
    description: 'Growing SaaS / agency.',
    features: [
      'Everything in Starter',
      'Unlimited Ask Your CFO',
      'Anomaly alerts',
      'Decision Journal',
      'Scenario modeling',
    ],
    cta: 'Create account',
    href: '/signup?plan=pro',
    highlighted: true,
  },
  {
    name: 'Business',
    price: '$199',
    cadence: '/month',
    description: 'Multi-member teams.',
    features: ['Everything in Pro', '5 team members', 'Audit log access', 'Priority support'],
    cta: 'Create account',
    href: '/signup?plan=business',
  },
];

export default function PricingPage() {
  return (
    <div className="container py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-4xl font-bold tracking-tight">Planned pricing</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          AI CFO is still in development. These plans are not on sale yet.
        </p>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {TIERS.map((tier) => (
          <Card key={tier.name} className={tier.highlighted ? 'border-primary' : ''}>
            <CardHeader>
              <CardTitle>{tier.name}</CardTitle>
              <div className="flex items-baseline gap-1">
                <span className="font-numeric text-3xl font-bold">{tier.price}</span>
                <span className="text-sm text-muted-foreground">{tier.cadence}</span>
              </div>
              <p className="text-sm text-muted-foreground">{tier.description}</p>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ul className="flex flex-col gap-2 text-sm">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 text-primary" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button asChild variant={tier.highlighted ? 'default' : 'outline'}>
                <Link href={tier.href}>{tier.cta}</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
