import Link from "next/link";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <main className="mx-auto w-full max-w-page flex-1 px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 max-w-prose text-ink-muted">{description}</p>
      <div className="mt-6 max-w-prose rounded-xl border border-dashed border-line p-4">
        <p className="text-sm text-ink-muted">
          Nothing is listed here yet. In the meantime, tell the assistant what you need and it
          will point you to the right reed product.
        </p>
        <Link
          href="/chat"
          className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 font-medium text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Ask the assistant
        </Link>
      </div>
    </main>
  );
}
