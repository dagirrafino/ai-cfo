import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Security',
  description: 'How AI CFO handles your data.',
};

export default function SecurityPage() {
  return (
    <article className="container max-w-3xl py-16 prose prose-neutral dark:prose-invert">
      <h1>Security</h1>
      <p className="lead">
        AI CFO is still in development. This page describes what is in place today.
      </p>
      <h2>Access control</h2>
      <p>
        Every table with financial data uses Postgres Row Level Security, so you can only read data
        from workspaces you belong to.
      </p>
      <h2>Bank data</h2>
      <p>
        Transactions come from the CSV files you upload. AI CFO does not ask for your bank login
        and cannot move money.
      </p>
      <h2>AI answers</h2>
      <p>
        Your question and the figures needed to answer it are sent to a language model provider.
        Numbers in the answer are checked against your data before you see them.
      </p>
      <h2>Reporting a vulnerability</h2>
      <p>
        Email <a href="mailto:contact.serafino@proton.me">contact.serafino@proton.me</a>.
      </p>
    </article>
  );
}
