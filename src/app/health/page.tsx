import type { Metadata } from "next";
import { Suspense } from "react";
import { HealthStatus } from "./HealthStatus";

export const metadata: Metadata = { title: "Health" };

export default function HealthPage() {
  return (
    <main className="mx-auto w-full max-w-page flex-1 px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Health check</h1>
      <p className="mt-3 max-w-prose text-ink-muted">
        Fetches data from an external endpoint on the server at request time.
      </p>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Checking...</p>}>
        <HealthStatus />
      </Suspense>
    </main>
  );
}
