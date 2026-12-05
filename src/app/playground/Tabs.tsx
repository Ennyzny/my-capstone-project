"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { nextTabIndex } from "@/lib/playground/keyboard";

export type TabItem = {
  id: string;
  label: string;
  content: ReactNode;
};

type TabsProps = {
  items: readonly TabItem[];
  /** Accessible name for the tablist. */
  label: string;
  defaultId?: string;
};

/**
 * W3C APG "Tabs" pattern, automatic activation: arrow keys move focus and
 * select; Home/End jump; only the selected tab is in the Tab order (roving
 * tabindex) and the panel itself is focusable so keyboard users can reach it.
 */
export function Tabs({ items, label, defaultId }: TabsProps) {
  const baseId = useId();
  const [selectedId, setSelectedId] = useState(defaultId ?? items[0]?.id);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const tabDomId = (id: string) => `${baseId}-tab-${id}`;
  const panelDomId = (id: string) => `${baseId}-panel-${id}`;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = items.findIndex((i) => i.id === selectedId);
    const target = nextTabIndex(event.key, current, items.length);
    if (target === null) return;
    event.preventDefault();
    setSelectedId(items[target].id);
    tabRefs.current[target]?.focus();
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label={label}
        aria-orientation="horizontal"
        onKeyDown={onKeyDown}
        className="flex gap-1 border-b border-zinc-300 dark:border-zinc-700"
      >
        {items.map((item, index) => {
          const selected = item.id === selectedId;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={tabDomId(item.id)}
              aria-selected={selected}
              aria-controls={panelDomId(item.id)}
              tabIndex={selected ? 0 : -1}
              onClick={() => setSelectedId(item.id)}
              className={`-mb-px border-b-2 px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 ${
                selected
                  ? "border-current"
                  : "border-transparent text-zinc-600 dark:text-zinc-400"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={panelDomId(item.id)}
          aria-labelledby={tabDomId(item.id)}
          hidden={item.id !== selectedId}
          tabIndex={0}
          className="py-4 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
