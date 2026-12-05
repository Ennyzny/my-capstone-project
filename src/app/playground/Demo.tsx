"use client";

import { useState } from "react";
import { Disclosure } from "./Disclosure";
import { Modal } from "./Modal";
import { Tabs, type TabItem } from "./Tabs";

const TAB_ITEMS: readonly TabItem[] = [
  { id: "reed", label: "Reed", content: <p>Reed grows fast and needs no fertiliser.</p> },
  { id: "care", label: "Care", content: <p>Wipe with a damp cloth. Dry flat.</p> },
  { id: "ship", label: "Shipping", content: <p>Plastic-free packaging, 3-5 working days.</p> },
];

export function Demo() {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-8 space-y-10">
      <section aria-labelledby="pg-modal">
        <h2 id="pg-modal" className="mb-3 text-xl font-semibold">
          Modal dialog
        </h2>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded bg-emerald-700 px-4 py-2 text-white focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Open dialog
        </button>
        <Modal open={open} onClose={() => setOpen(false)} title="Delete this product?">
          <p>This cannot be undone.</p>
          <label className="mt-3 block text-sm">
            Type the product name to confirm
            <input className="mt-1 block w-full rounded border border-zinc-400 px-2 py-1" />
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-zinc-400 px-3 py-1"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded bg-red-700 px-3 py-1 text-white"
            >
              Delete
            </button>
          </div>
        </Modal>
      </section>

      <section aria-labelledby="pg-tabs">
        <h2 id="pg-tabs" className="mb-3 text-xl font-semibold">
          Tabs
        </h2>
        <Tabs items={TAB_ITEMS} label="Product information" />
      </section>

      <section aria-labelledby="pg-disc">
        <h2 id="pg-disc" className="mb-3 text-xl font-semibold">
          Disclosure
        </h2>
        <Disclosure summary="What is reed made into?">
          <p>Straws, baskets, mats and thatch.</p>
        </Disclosure>
      </section>
    </div>
  );
}
