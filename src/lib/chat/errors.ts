export const GENERIC_ERROR = "Something went wrong. Your message is still here.";

/**
 * Text to show for a failed request. Our own route answers with
 * `{"error": "..."}` (bad input, rate limit); `useChat` puts that body in
 * `error.message`. Only that exact shape is shown. Anything else (network
 * failures, unexpected bodies) gets the generic text so internals never
 * reach the screen.
 */
export function describeChatError(error: unknown): string {
  if (!(error instanceof Error)) return GENERIC_ERROR;
  try {
    const body: unknown = JSON.parse(error.message);
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string" &&
      body.error.length > 0 &&
      body.error.length <= 200
    ) {
      return body.error;
    }
  } catch {
    /* not JSON */
  }
  return GENERIC_ERROR;
}

const MAX_LOG_CHARS = 300;

/**
 * One-line, server-log-safe summary of a failed model call: error name, HTTP
 * status and message only. It deliberately leaves out request bodies, headers
 * and the conversation (CLAUDE.md rule 11: never log user input). Anything
 * that looks like an API key or bearer token is masked, and the text is cut
 * to a fixed length. The visitor never sees this; only the server log does.
 */
export function summarizeUpstreamError(error: unknown): string {
  if (typeof error !== "object" || error === null) {
    return "non-error value thrown";
  }
  const e = error as { name?: unknown; statusCode?: unknown; message?: unknown };
  const name = typeof e.name === "string" ? e.name : "Error";
  const status = typeof e.statusCode === "number" ? e.statusCode : "n/a";
  const message = typeof e.message === "string" ? e.message : "no message";
  const safe = message
    .replace(/gsk_[A-Za-z0-9_-]+/g, "gsk_***")
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, "sk-***")
    .replace(/Bearer\s+\S+/gi, "Bearer ***")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LOG_CHARS);
  return `${name} status=${status} message=${safe}`;
}

export const GENERIC_TOOL_ERROR = "The lead check couldn't run. Please try again.";

/**
 * Text to show on a failed tool card. The tool's own errors are short
 * sentences written for visitors; schema-validation failures (the model sent
 * bad arguments) are long, machine-shaped text. Only a short, single-line
 * message is shown; anything else gets the generic text.
 */
export function describeToolError(errorText: unknown): string {
  if (typeof errorText !== "string") return GENERIC_TOOL_ERROR;
  const text = errorText.trim();
  if (text.length === 0 || text.length > 120 || /[\n{}\[\]]/.test(text)) {
    return GENERIC_TOOL_ERROR;
  }
  return text;
}
