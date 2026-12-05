import type { Metadata } from "next";
import { Demo } from "./Demo";

export const metadata: Metadata = {
  title: "Playground",
  description: "Hand-built ARIA modal, tabs and disclosure.",
};

export default function PlaygroundPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">ARIA playground</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Hand-built components, no libraries. Keyboard only.
      </p>
      <Demo />
    </main>
  );
}
