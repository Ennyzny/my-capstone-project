"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorPanel, primaryAction, secondaryAction } from "./ErrorPanel";

/**
 * Body of every `error.tsx`. `retry` re-fetches and re-renders the segment
 * (Next's own recovery). `digest` lets someone match this screen to a server
 * log line without showing server internals.
 */
export function RouteError({
  error,
  retry,
  what,
}: {
  error: unknown;
  retry: () => void;
  /** Short noun phrase for the copy: "the chat", "this page". */
  what: string;
}) {
  const [clicked, setClicked] = useState(false);
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  useEffect(() => {
    // Log only the digest: a client error's message can contain user input.
    console.error("[route error]", digest ?? "no digest");
  }, [digest]);

  return (
    <ErrorPanel
      role="alert"
      title={`We couldn't load ${what}`}
      actions={
        <>
          <button
            type="button"
            className={primaryAction}
            disabled={clicked}
            onClick={() => {
              if (clicked) return;
              setClicked(true);
              retry();
            }}
          >
            Try again
          </button>
          <Link href="/" className={secondaryAction}>
            Go to the home page
          </Link>
        </>
      }
    >
      Something went wrong on our side. Trying again often fixes it.
      {digest ? <span className="mt-2 block text-xs">Reference: {digest}</span> : null}
    </ErrorPanel>
  );
}
