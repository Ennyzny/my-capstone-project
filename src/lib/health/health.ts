export type HealthReport = {
  ok: boolean;
  status: number;
  source: string;
  title: string | null;
  fetchedAt: string;
};

/** Default public endpoint: needs no key, so nothing secret is required. */
export const DEFAULT_HEALTH_URL = "https://jsonplaceholder.typicode.com/todos/1";

/** Only http(s) URLs are accepted; anything else falls back to the default. */
export function resolveHealthUrl(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_HEALTH_URL;
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : DEFAULT_HEALTH_URL;
  } catch {
    return DEFAULT_HEALTH_URL;
  }
}

/** Pulls a display title out of unknown JSON without trusting its shape. */
export function extractTitle(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const title = (body as Record<string, unknown>).title;
  return typeof title === "string" && title.trim() !== "" ? title.trim() : null;
}

export function buildReport(
  source: string,
  status: number,
  body: unknown,
  now: Date,
): HealthReport {
  return {
    ok: status >= 200 && status < 300,
    status,
    source,
    title: extractTitle(body),
    fetchedAt: now.toISOString(),
  };
}
