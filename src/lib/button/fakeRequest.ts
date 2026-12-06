/** Fake async call for the button demo: random delay, configurable failure. */

export type Outcome = "random" | "success" | "failure";

export type FakeRequestOptions = {
  /** "random" uses failureRate; the others force the result. Default "random". */
  outcome?: Outcome;
  /** Probability in [0, 1] that a "random" request fails. Default 0.2. */
  failureRate?: number;
  minMs?: number;
  maxMs?: number;
  /** Injectable for tests. Must return a number in [0, 1). */
  random?: () => number;
  /** Injectable for tests. */
  wait?: (ms: number) => Promise<void>;
};

export const DEFAULT_FAILURE_RATE = 0.2;

const defaultWait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function pickDelay(
  minMs: number,
  maxMs: number,
  random: () => number,
): number {
  const lo = Math.max(0, Math.min(minMs, maxMs));
  const hi = Math.max(0, Math.max(minMs, maxMs));
  return Math.round(lo + (hi - lo) * random());
}

export function shouldFail(
  outcome: Outcome,
  failureRate: number,
  random: () => number,
): boolean {
  if (outcome === "success") return false;
  if (outcome === "failure") return true;
  const rate = Math.min(1, Math.max(0, failureRate));
  return random() < rate;
}

export async function runFakeRequest(
  options: FakeRequestOptions = {},
): Promise<void> {
  const {
    outcome = "random",
    failureRate = DEFAULT_FAILURE_RATE,
    minMs = 900,
    maxMs = 2200,
    random = Math.random,
    wait = defaultWait,
  } = options;

  await wait(pickDelay(minMs, maxMs, random));
  if (shouldFail(outcome, failureRate, random)) {
    throw new Error("Request failed");
  }
}
