"use client";

import { RotateCw, TriangleAlert, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChatErrorInfo } from "@/lib/chat/errors";

const PREVIEW_CHARS = 80;

function preview(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > PREVIEW_CHARS ? `${flat.slice(0, PREVIEW_CHARS)}…` : flat;
}

/** Counts down once a second from `seconds` to 0. Starts when the component mounts. */
function useCountdown(seconds: number): number {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (seconds <= 0) return;
    const id = setInterval(() => setLeft((n) => Math.max(n - 1, 0)), 1000);
    return () => clearInterval(id);
  }, [seconds]);
  return left;
}

/**
 * The designed failure state for a chat turn. It says what happened, what the
 * retry will resend (the last message, not the conversation), and offers one
 * retry button that cannot be fired twice. A rate limit disables the button
 * until the server's wait is over, so a retry never just fails again.
 *
 * It is mounted fresh for every failure (the parent unmounts it when a retry
 * starts), so its "already clicked" and countdown state need no reset logic.
 */
export function ChatError({
  info,
  failedMessage,
  onRetry,
}: {
  info: ChatErrorInfo;
  /** Text of the user message the retry will answer again. */
  failedMessage: string | undefined;
  onRetry: () => void;
}) {
  const waitLeft = useCountdown(info.retryAfterSeconds ?? 0);
  const [clicked, setClicked] = useState(false);
  const firedRef = useRef(false);
  const waiting = waitLeft > 0;
  const Icon = info.kind === "network" ? WifiOff : TriangleAlert;
  const rewrite = info.kind === "interrupted" || info.kind === "unanswered";

  const retry = () => {
    // A ref, not state: two clicks in the same frame both see `clicked === false`.
    if (firedRef.current || waiting) return;
    firedRef.current = true;
    setClicked(true);
    onRetry();
  };

  return (
    <div
      role="alert"
      data-kind={info.kind}
      className="rounded-xl border border-line bg-surface-muted p-4 text-sm text-ink motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300"
    >
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
        <div className="min-w-0">
          <p className="font-semibold">{info.title}</p>
          <p className="text-ink-muted">{info.detail}</p>
        </div>
      </div>

      {failedMessage ? (
        <p className="mt-3 min-w-0 truncate text-xs text-ink-muted">
          {rewrite ? "Will answer again: " : "Will resend: "}
          “{preview(failedMessage)}”
        </p>
      ) : null}

      <button
        type="button"
        onClick={retry}
        disabled={clicked || waiting}
        className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink px-4 font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50"
      >
        <RotateCw aria-hidden="true" className="size-4" />
        {waiting ? (
          <span>
            Try again<span aria-hidden="true"> in {waitLeft}s</span>
            <span className="sr-only"> (available in {waitLeft} seconds)</span>
          </span>
        ) : (
          "Try again"
        )}
      </button>
    </div>
  );
}
