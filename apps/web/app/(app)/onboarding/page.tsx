import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getUserWorkspace, createWorkspace } from '@/lib/actions/workspace';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const metadata: Metadata = { title: 'Set up your workspace' };

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // If already has workspace, skip onboarding
  const workspace = await getUserWorkspace();
  if (workspace) redirect('/dashboard');

  async function submit(formData: FormData) {
    'use server';
    await createWorkspace(formData);
    redirect('/settings/integrations?onboarding=1');
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold">Set up your workspace</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Takes 30 seconds. You can change everything later.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>About your business</CardTitle>
          <CardDescription>This helps us set up your numbers correctly.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={submit} className="flex flex-col gap-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Business name</Label>
              <Input id="name" name="name" placeholder="Acme Inc." required autoFocus />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="currency">Base currency</Label>
              <select
                id="currency"
                name="currency"
                defaultValue="USD"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="USD">USD — US Dollar</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
                <option value="IDR">IDR — Indonesian Rupiah</option>
                <option value="SGD">SGD — Singapore Dollar</option>
                <option value="AUD">AUD — Australian Dollar</option>
                <option value="CAD">CAD — Canadian Dollar</option>
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="vertical">Business type (optional)</Label>
              <select
                id="vertical"
                name="vertical"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Select one…</option>
                <option value="saas">SaaS</option>
                <option value="agency">Agency / Services</option>
                <option value="ecommerce">E-commerce</option>
                <option value="creator">Creator</option>
                <option value="other">Other</option>
              </select>
            </div>

            <Button type="submit" className="mt-2">
              Continue →
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
