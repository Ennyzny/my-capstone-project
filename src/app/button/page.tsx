import type { Metadata } from "next";
import { Demo } from "./Demo";

export const metadata: Metadata = {
  title: "Stateful button",
  description: "A button that communicates its whole lifecycle with motion.",
};

const CHOICES: { term: string; why: string }[] = [
  {
    term: "Press: 80 ms in, 320 ms spring out",
    why: "Pressing must feel instant, so it is fast. Release can take its time, and a small overshoot (cubic-bezier 0.34, 1.56, 0.64, 1) makes it feel physical.",
  },
  {
    term: "Hover and focus: 140 to 240 ms, ease-out",
    why: "Under 100 ms looks like a flicker, over 300 ms feels laggy on something you hover constantly. The hover tint is an overlay fading in, not a background-color change.",
  },
  {
    term: "Label swap: 130 ms out, 220 ms in after a 70 ms delay",
    why: "Exit is faster than entrance so the old label is gone before the new one lands. Forward steps slide up, returns slide down, so direction tells you which way the flow went. Easing is ease-out (0.22, 1, 0.36, 1): things arriving should decelerate.",
  },
  {
    term: "Spinner: 800 ms linear",
    why: "Constant motion is the one place linear is right. Any easing would make a spinner look like it is stuttering.",
  },
  {
    term: "Success: 260 ms colour crossfade, check pops in 320 ms",
    why: "Success is a reward, so it gets the bouncy spring. It rests for 1.8 s, long enough to read and short enough not to block the next action.",
  },
  {
    term: "Error: one 380 ms shake, colour stays, label becomes a retry",
    why: "Shakes say 'no' without words, but only once. The red and the retry label persist, so nothing depends on the shake being seen.",
  },
  {
    term: "No width animation, on purpose",
    why: "Width is a layout property and would reflow neighbours every frame. All labels sit in one grid cell, so the button is as wide as its longest label in every state and nothing around it moves.",
  },
  {
    term: "Interruptible by construction",
    why: "State lives in one data attribute and CSS transitions retarget from their current value, so spam-clicking or hovering mid-transition just starts a new transition. A ref blocks double submits while loading.",
  },
  {
    term: "Reduced motion: feedback stays, movement goes",
    why: "Under prefers-reduced-motion nothing slides, scales, spins or shakes. Labels still cross-fade, colour still changes, the spinner pulses instead of rotating, and the focus ring still appears.",
  },
];

export default function ButtonPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Stateful button</h1>
      <p className="mt-2 text-ink-muted">
        idle, hover, focus, press, loading, success, error and disabled, all
        transitions and no snaps. Both buttons below are the same component
        with different labels and icons. Use the controls to force a result,
        and try spam-clicking, tabbing to them, or turning on reduced motion
        in your OS.
      </p>
      <Demo />

      <section className="mt-12" aria-labelledby="choices">
        <h2 id="choices" className="text-xl font-semibold">
          Duration and easing choices
        </h2>
        <dl className="mt-4 space-y-4">
          {CHOICES.map((c) => (
            <div key={c.term}>
              <dt className="font-medium">{c.term}</dt>
              <dd className="text-sm text-ink-muted">{c.why}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
