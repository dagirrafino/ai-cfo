import { notFound } from 'next/navigation';

interface BlogPageProps {
  params: Promise<{ slug: string }>;
}

export default async function BlogPostPage({ params }: BlogPageProps) {
  const { slug } = await params;

  // TODO(Phase 5): wire up MDX or CMS-backed blog content
  if (!slug) notFound();

  return (
    <article className="container max-w-3xl py-16">
      <h1 className="text-4xl font-bold tracking-tight">Coming soon: {slug}</h1>
      <p className="mt-4 text-muted-foreground">Blog content will land in Phase 5 (launch prep).</p>
    </article>
  );
}
