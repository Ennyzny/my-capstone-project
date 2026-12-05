"use client";

import { useId, useState, type ReactNode } from "react";

type DisclosureProps = {
  /** Visible text of the toggle button. */
  summary: string;
  children: ReactNode;
  defaultOpen?: boolean;
};

/**
 * W3C APG "Disclosure" pattern: a native <button> (Enter and Space work for
 * free) that toggles `aria-expanded` and controls a content region.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
}: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <div className="rounded border border-zinc-300 dark:border-zinc-700">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {summary}
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {/* `hidden` removes the region from the a11y tree and the tab order. */}
      <div id={contentId} hidden={!open} className="px-4 pb-4">
        {children}
      </div>
    </div>
  );
}
