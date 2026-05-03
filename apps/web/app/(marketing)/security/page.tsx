import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Security',
  description: 'How AI CFO handles your data.',
};

export default function SecurityPage() {
  return (
    <article className="container max-w-3xl py-16 prose prose-neutral dark:prose-invert">
      <h1>Security at AI CFO</h1>
      <p className="lead">
        We handle financial data. We treat it like the financial data of someone who would otherwise
        hire a $400/hr CPA.
      </p>
      <h2>Data in transit and at rest</h2>
      <p>
        TLS 1.3 enforced everywhere. Database encrypted at rest with AES-256. OAuth tokens
        encrypted at the application layer before storage.
      </p>
      <h2>Access control</h2>
      <p>
        Postgres Row Level Security on every workspace-scoped table. The only data you can read is
        data attached to a workspace you are a member of. No exceptions.
      </p>
      <h2>What we never do</h2>
      <ul>
        <li>We never log auth tokens.</li>
        <li>We never expose tokens in API responses.</li>
        <li>We never use your data to train models.</li>
        <li>We never share account numbers in full — last 4 digits only in the UI.</li>
      </ul>
      <h2>Compliance roadmap</h2>
      <p>
        SOC 2 Type 1 once we hit $10k MRR; Type 2 at $50k MRR. Until then, the ToS and our DPA are
        the contractual basis.
      </p>
      <h2>Reporting a vulnerability</h2>
      <p>
        Email security@ai-cfo.example with details. We respond within 48 hours during business
        days.
      </p>
    </article>
  );
}
