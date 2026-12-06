import type { ReactNode } from "react";

/**
 * Shared look for route-level failure and "nothing here" pages: one heading,
 * one plain sentence, and the next actions as children. Server-safe (no hooks).
 */
export function ErrorPanel({
  title,
  children,
  actions,
  role,
}: {
  /** "alert" for a failure; leave unset for a plain "nothing here" page. */
  role?: "alert";
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-page flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <div
        role={role}
        className="max-w-prose rounded-xl border border-line bg-surface-muted p-6 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300"
      >
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-ink-muted">{children}</p>
        <div className="mt-5 flex flex-wrap gap-3">{actions}</div>
      </div>
    </main>
  );
}

export const primaryAction =
  "inline-flex min-h-11 items-center rounded-lg bg-brand px-4 font-medium text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50";
export const secondaryAction =
  "inline-flex min-h-11 items-center rounded-lg border border-ink px-4 font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
