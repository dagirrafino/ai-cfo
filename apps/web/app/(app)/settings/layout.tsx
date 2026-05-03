import Link from 'next/link';

const SETTINGS_NAV = [
  { label: 'Integrations', href: '/settings/integrations' },
  { label: 'Billing', href: '/settings/billing' },
  { label: 'Team', href: '/settings/team' },
  { label: 'Danger zone', href: '/settings/danger-zone' },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
      </div>
      <div className="flex gap-6">
        <nav className="flex w-48 flex-col gap-1 text-sm">
          {SETTINGS_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
