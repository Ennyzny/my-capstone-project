/** Same frame as the live panel (see Chat.tsx), so swapping them shifts nothing. */
export const PANEL_FRAME =
  "flex h-[calc(var(--vvh,100dvh)-11rem)] min-h-80 flex-col overflow-hidden rounded-xl border border-line bg-surface sm:h-[calc(var(--vvh,100dvh)-9rem)]";

const bar = "rounded bg-line motion-safe:animate-pulse";

/**
 * Placeholder for the chat panel while it loads. It reuses the live panel's
 * paddings and line heights (header 2x py-2 + 44px button, greeting bubble,
 * label + 44px input + hint) with grey bars where text will be, so the real
 * panel replaces it without any layout shift.
 */
export function ChatSkeleton() {
  return (
    <div role="status" aria-label="Loading the chat" className={PANEL_FRAME}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <div className={`h-5 w-28 ${bar}`} aria-hidden="true" />
        <div className="min-h-11" aria-hidden="true" />
      </div>

      <div className="min-h-0 flex-1 space-y-3 px-4 py-4" aria-hidden="true">
        <div className="flex justify-start">
          <div className="w-[85%] max-w-[85%] space-y-2 rounded-2xl rounded-bl-sm border border-line bg-surface-muted px-4 py-2.5">
            <div className={`h-4 w-full ${bar}`} />
            <div className={`h-4 w-4/5 ${bar}`} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {["w-56", "w-40", "w-44"].map((w) => (
            <div key={w} className={`h-11 max-w-full rounded-full ${w} ${bar}`} />
          ))}
        </div>
      </div>

      <div className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className={`mb-1 h-4 w-24 ${bar}`} aria-hidden="true" />
        <div className="flex items-end gap-2" aria-hidden="true">
          <div className="min-h-11 flex-1 rounded-lg border border-line bg-surface" />
          <div className={`min-h-11 min-w-20 rounded-lg ${bar}`} />
        </div>
        <div className={`mt-1 h-4 w-64 max-w-full ${bar}`} aria-hidden="true" />
      </div>
    </div>
  );
}
