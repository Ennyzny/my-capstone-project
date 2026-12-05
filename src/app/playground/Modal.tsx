"use client";

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { trapFocusTarget } from "@/lib/playground/keyboard";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  /** Visible heading; also the dialog's accessible name. */
  title: string;
  children: ReactNode;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * W3C APG "Dialog (Modal)" pattern.
 * - role="dialog" + aria-modal + aria-labelledby
 * - focus moves into the dialog on open, is trapped, and returns to the
 *   opener on close
 * - Escape closes
 * - everything outside is made `inert` so neither Tab nor a screen reader's
 *   virtual cursor can reach the background
 */
export function Modal({ open, onClose, title, children }: ModalProps) {
  const titleId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const opener = document.activeElement;
    const host = hostRef.current;

    // Make the rest of the page inert; remember only what we changed.
    const changed: Element[] = [];
    for (const el of Array.from(document.body.children)) {
      if (el !== host && !el.hasAttribute("inert")) {
        el.setAttribute("inert", "");
        changed.push(el);
      }
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const dialog = dialogRef.current;
    const first = dialog?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? dialog)?.focus();

    return () => {
      for (const el of changed) el.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
      // Return focus to whatever opened the dialog.
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    const current = focusable.indexOf(document.activeElement as HTMLElement);
    const target = trapFocusTarget(current, focusable.length, event.shiftKey);
    if (target === null) return;
    event.preventDefault();
    focusable[target].focus();
  }

  function onBackdropMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return createPortal(
    <div ref={hostRef}>
      <div
        onMouseDown={onBackdropMouseDown}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className="w-full max-w-md rounded bg-white p-6 text-zinc-900 shadow-xl dark:bg-zinc-900 dark:text-zinc-100"
        >
          <h2 id={titleId} className="text-xl font-semibold">
            {title}
          </h2>
          <div className="mt-3">{children}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
