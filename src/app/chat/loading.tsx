import { ChatSkeleton } from "./ChatSkeleton";

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 sm:px-6 sm:py-6">
      <h1 className="sr-only text-2xl font-semibold tracking-tight sm:not-sr-only sm:mb-3">
        Ask the assistant
      </h1>
      <ChatSkeleton />
    </main>
  );
}
