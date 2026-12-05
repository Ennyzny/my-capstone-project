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
      <p className="mt-6 inline-block rounded border border-dashed border-line px-3 py-1 text-sm text-ink-muted">
        Placeholder: content coming soon.
      </p>
    </main>
  );
}
