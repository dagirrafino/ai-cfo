import type { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Onboarding',
};

export default function OnboardingPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Welcome aboard</h1>
        <p className="text-sm text-muted-foreground">
          A few steps to set up your workspace. We will wire the actual flow in Phase 0b once
          Supabase is connected.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Step 1 — Profile</CardTitle>
          <CardDescription>Name, timezone.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button disabled>Coming up next</Button>
        </CardContent>
      </Card>
    </div>
  );
}
