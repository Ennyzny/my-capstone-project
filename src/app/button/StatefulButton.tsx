"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, LoaderCircle, RotateCcw } from "lucide-react";
import "./StatefulButton.css";

export type ButtonStatus = "idle" | "loading" | "success" | "error";

export type ButtonLabels = {
  idle: string;
  loading: string;
  success: string;
  error: string;
};

type StatefulButtonProps = {
  labels: ButtonLabels;
  /** Resolve = success, reject/throw = error. */
  onAction: () => Promise<void>;
  /** Icon shown beside the idle label. */
  icon?: ReactNode;
  disabled?: boolean;
  /** How long the success state stays before returning to idle. */
  resetAfterMs?: number;
};

const LAYERS: ButtonStatus[] = ["idle", "loading", "success", "error"];

export function StatefulButton({
  labels,
  onAction,
  icon,
  disabled = false,
  resetAfterMs = 1800,
}: StatefulButtonProps) {
  const [status, setStatus] = useState<ButtonStatus>("idle");
  const busy = useRef(false);
  const mounted = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const run = useCallback(async () => {
    // A ref, not state: two clicks in the same frame must not both start.
    if (busy.current || disabled) return;
    busy.current = true;
    if (timer.current) clearTimeout(timer.current);
    setStatus("loading");
    try {
      await onAction();
      if (!mounted.current) return;
      setStatus("success");
      timer.current = setTimeout(() => setStatus("idle"), resetAfterMs);
    } catch {
      if (mounted.current) setStatus("error");
    } finally {
      busy.current = false;
    }
  }, [disabled, onAction, resetAfterMs]);

  const icons: Record<ButtonStatus, ReactNode> = {
    idle: icon ? <span className="sb-nudge">{icon}</span> : null,
    loading: <LoaderCircle className="sb-spin" aria-hidden="true" size={18} />,
    success: <Check className="sb-pop" aria-hidden="true" size={18} />,
    error: <RotateCcw className="sb-pop" aria-hidden="true" size={18} />,
  };

  return (
    <>
      {/* Not disabled while loading: focus stays put and clicks are ignored. */}
      <button
        type="button"
        className="sb"
        data-status={status}
        disabled={disabled}
        aria-disabled={status === "loading" ? true : undefined}
        aria-busy={status === "loading"}
        onClick={run}
      >
        <span className="sb-bg sb-bg--success" aria-hidden="true" />
        <span className="sb-bg sb-bg--error" aria-hidden="true" />
        <span className="sb-ring" aria-hidden="true" />
        <span className="sb-viewport">
          {LAYERS.map((layer) => (
            <span
              key={layer}
              className="sb-layer"
              data-layer={layer}
              aria-hidden={status !== layer}
            >
              {icons[layer]}
              {labels[layer]}
            </span>
          ))}
        </span>
      </button>
      <span role="status" className="sr-only">
        {status === "idle" ? "" : labels[status]}
      </span>
    </>
  );
}
