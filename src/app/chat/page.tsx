import type { Metadata } from "next";
import { Chat } from "./Chat";

export const metadata: Metadata = { title: "Chat" };

export default function ChatPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 sm:px-6 sm:py-6">
      {/* Visible from sm up. On phones the space is needed for the input, so
          the heading stays available to screen readers only. */}
      <h1 className="sr-only text-2xl font-semibold tracking-tight sm:not-sr-only sm:mb-3">
        Ask the assistant
      </h1>
      <Chat />
    </main>
  );
}
