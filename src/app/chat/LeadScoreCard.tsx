"use client";

import { LoaderCircle, RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { describeToolError } from "@/lib/chat/errors";
import type { LeadScore, LeadTier } from "@/lib/chat/lead-score";
import type { ChatUIMessage } from "@/lib/chat/tools";

/**
 * Renders one `scoreLead` tool part. The part is a small state machine, and
 * each state answers a different question for the visitor:
 *
 *   input-streaming  "What is it doing?"        placeholders fill in as input arrives
 *   input-available  "With what input?"         the full input, and a working indicator
 *   output-available "What came back?"          the score card
 *   output-error     "What went wrong?"         a plain message, the input, and a retry
 *
 *   input-streaming -> input-available -> output-available
 *                                      \-> output-error
 *
 * The shell (border, size) is the same node in every state, and the content
 * inside it is re-keyed per state, so a state change is a 200 ms crossfade in
 * a box that keeps its minimum height: nothing jumps.
 */
export type ScoreLeadPart = Extract<
  ChatUIMessage["parts"][number],
  { type: "tool-scoreLead" }
>;

type Fields = {
  purpose?: string;
  quantity?: number;
  timeline?: string;
  country?: string;
};

const WORDS: Record<string, string> = {
  personal: "For themselves",
  gift: "A gift",
  business: "For a business",
  "this-week": "This week",
  "this-month": "This month",
  later: "No rush",
};

function InputChips({
  input,
  pending,
  dim = false,
}: {
  input: Fields | undefined;
  /** While input is still arriving, an empty field is a shimmering placeholder. */
  pending: boolean;
  dim?: boolean;
}) {
  const rows: [string, string | undefined][] = [
    ["Purpose", input?.purpose ? (WORDS[input.purpose] ?? input.purpose) : undefined],
    ["Quantity", input?.quantity !== undefined ? String(input.quantity) : undefined],
    ["Timing", input?.timeline ? (WORDS[input.timeline] ?? input.timeline) : undefined],
    ["Delivery", input?.country ? input.country.toUpperCase() : undefined],
  ];
  return (
    <dl className={`grid grid-cols-2 gap-x-4 gap-y-2 text-sm ${dim ? "opacity-70" : ""}`}>
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-ink-muted">{label}</dt>
          <dd className="truncate font-medium text-ink">
            {value ? (
              value
            ) : pending ? (
              <span
                aria-hidden="true"
                className="block h-4 w-16 rounded bg-line motion-safe:animate-pulse"
              />
            ) : (
              <span className="font-normal text-ink-muted">Not given</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const TIER_TEXT: Record<LeadTier, { label: string; ring: string }> = {
  hot: { label: "Hot lead", ring: "text-brand" },
  warm: { label: "Warm lead", ring: "text-ink" },
  cold: { label: "Early stage", ring: "text-ink-muted" },
};

const RADIUS = 36;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** A hand-rolled SVG ring. It draws from empty to the score on mount. */
function ScoreRing({ score, tier }: { score: number; tier: LeadTier }) {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const fraction = drawn ? score / 100 : 0;
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 88 88" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="44" cy="44" r={RADIUS} fill="none" strokeWidth="8" className="stroke-line" />
        <circle
          cx="44"
          cy="44"
          r={RADIUS}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className={`stroke-current ${TIER_TEXT[tier].ring} motion-safe:transition-[stroke-dashoffset] motion-safe:duration-700 motion-safe:ease-out`}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold leading-none text-ink">{score}</span>
        <span className="text-xs text-ink-muted">of 100</span>
      </div>
    </div>
  );
}

function ScoreResult({ result }: { result: LeadScore }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <ScoreRing score={result.score} tier={result.tier} />
        <div className="min-w-0">
          <p className="text-xs text-ink-muted">Lead score</p>
          <p className="text-lg font-semibold text-ink">{TIER_TEXT[result.tier].label}</p>
          <p className="text-sm text-ink-muted">{result.nextStep}</p>
        </div>
      </div>
      <ul className="space-y-2">
        {result.factors.map((f) => (
          <li key={f.key} className="text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-ink">{f.label}</span>
              <span className="tabular-nums text-ink-muted">
                {f.points}/{f.max}
              </span>
            </div>
            <div
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-line"
              role="meter"
              aria-label={`${f.label} score`}
              aria-valuemin={0}
              aria-valuemax={f.max}
              aria-valuenow={f.points}
              aria-valuetext={`${f.points} of ${f.max}: ${f.detail}`}
            >
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: `${(f.points / f.max) * 100}%` }}
              />
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">{f.detail}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LeadScoreCard({
  part,
  onRetry,
  retryDisabled = false,
}: {
  part: ScoreLeadPart;
  onRetry: () => void;
  /** True while the assistant is still replying: a retry would collide with it. */
  retryDisabled?: boolean;
}) {
  const { state } = part;
  const isError = state === "output-error";
  const pending = state === "input-streaming" || state === "input-available";

  return (
    <div
      role="group"
      aria-label="Lead check"
      aria-busy={pending}
      data-state={state}
      className={`my-2 min-h-56 w-full max-w-[85%] rounded-2xl border bg-surface text-ink motion-safe:transition-colors motion-safe:duration-200 ${
        isError ? "border-danger" : "border-line"
      }`}
    >
      <div
        key={state}
        className="p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      >
        <Body part={part} onRetry={onRetry} retryDisabled={retryDisabled} />
      </div>
    </div>
  );
}

function Body({
  part,
  onRetry,
  retryDisabled,
}: {
  part: ScoreLeadPart;
  onRetry: () => void;
  retryDisabled: boolean;
}) {
  switch (part.state) {
    case "input-streaming":
      return (
        <div className="space-y-4">
          <p role="status" className="flex items-center gap-2 text-sm font-medium text-ink-muted">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-brand motion-safe:animate-pulse"
            />
            Preparing a lead check…
          </p>
          <InputChips input={part.input} pending />
        </div>
      );

    case "input-available":
      return (
        <div className="space-y-4">
          <p role="status" className="flex items-center gap-2 text-sm font-medium text-ink">
            <LoaderCircle
              aria-hidden="true"
              className="size-4 text-brand motion-safe:animate-spin"
            />
            Scoring this order…
          </p>
          <InputChips input={part.input} pending={false} />
          <div
            aria-hidden="true"
            className="h-1.5 overflow-hidden rounded-full bg-line"
          >
            <div className="h-full w-1/3 rounded-full bg-brand motion-safe:animate-pulse" />
          </div>
        </div>
      );

    case "output-available":
      return <ScoreResult result={part.output} />;

    case "output-error":
      return (
        <div role="alert" className="space-y-4">
          <div className="flex items-start gap-3">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
            <div className="min-w-0">
              <p className="font-semibold text-danger">Couldn&apos;t score this order</p>
              <p className="text-sm text-ink">{describeToolError(part.errorText)}</p>
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs text-ink-muted">What was checked</p>
            <InputChips input={part.input as Fields | undefined} pending={false} dim />
          </div>
          <button
            type="button"
            onClick={onRetry}
            disabled={retryDisabled}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-danger px-4 text-sm font-medium text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-40"
          >
            <RotateCw aria-hidden="true" className="size-4" />
            Try again
          </button>
        </div>
      );

    default:
      // approval-* and output-denied: this tool never asks for approval.
      return <p className="text-sm text-ink-muted">This check was not run.</p>;
  }
}
