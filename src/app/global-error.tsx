"use client";

import "./globals.css";

/**
 * Last resort: replaces the root layout, so it brings its own <html>/<body>
 * and cannot rely on the site header or fonts.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-surface p-6 text-ink">
        <div role="alert" className="max-w-prose rounded-xl border border-line bg-surface-muted p-6">
          <h1 className="text-2xl font-semibold tracking-tight">EkoTrstika hit a problem</h1>
          <p className="mt-2 text-ink-muted">
            The page failed to load. Trying again often fixes it.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 font-medium text-brand-ink"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
