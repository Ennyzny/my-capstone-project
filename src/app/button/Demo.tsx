"use client";

import { useCallback, useState } from "react";
import { Save, Send } from "lucide-react";
import { runFakeRequest, type Outcome } from "@/lib/button/fakeRequest";
import { StatefulButton } from "./StatefulButton";

const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: "random", label: "Random (20% fail)" },
  { value: "success", label: "Always succeed" },
  { value: "failure", label: "Always fail" },
];

export function Demo() {
  const [outcome, setOutcome] = useState<Outcome>("random");
  const [disabled, setDisabled] = useState(false);
  const [tally, setTally] = useState({ ok: 0, failed: 0 });
  const request = useCallback(async () => {
    try {
      await runFakeRequest({ outcome });
      setTally((t) => ({ ...t, ok: t.ok + 1 }));
    } catch (error) {
      setTally((t) => ({ ...t, failed: t.failed + 1 }));
      throw error;
    }
  }, [outcome]);

  return (
    <div className="mt-8 space-y-8">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Next result</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {OUTCOMES.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="outcome"
                value={o.value}
                checked={outcome === o.value}
                onChange={() => setOutcome(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={disabled}
            onChange={(e) => setDisabled(e.target.checked)}
          />
          Disable the buttons
        </label>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface-muted p-6">
        <StatefulButton
          labels={{
            idle: "Send message",
            loading: "Sending…",
            success: "Sent",
            error: "Failed, retry",
          }}
          icon={<Send aria-hidden="true" size={18} />}
          onAction={request}
          disabled={disabled}
        />
        <StatefulButton
          labels={{
            idle: "Save draft",
            loading: "Saving…",
            success: "Saved",
            error: "Failed, retry",
          }}
          icon={<Save aria-hidden="true" size={18} />}
          onAction={request}
          disabled={disabled}
        />
      </div>

      <p className="text-sm text-ink-muted" aria-live="off">
        Completed requests: {tally.ok} succeeded, {tally.failed} failed.
      </p>
    </div>
  );
}
