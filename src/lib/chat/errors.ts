export const GENERIC_ERROR = "Something went wrong. Your message is still here.";

/** What the route sends inside the stream when the model call fails mid-reply. */
export const STREAM_ERROR_TEXT = "Something went wrong. Please try again.";

export type ChatErrorKind =
  | "network" // the request never got an answer (offline, DNS, dropped)
  | "interrupted" // a reply started, then the stream broke
  | "rate-limit" // 429: wait, then retry
  | "server" // our route or the model provider answered with a failure
  | "unanswered"; // no error object, but no reply either (empty reply, refresh)

export type ChatErrorInfo = {
  kind: ChatErrorKind;
  title: string;
  detail: string;
  /** Present for rate limits: how long the retry button stays disabled. */
  retryAfterSeconds?: number;
};

function bodyOf(error: Error): { error?: string; retryAfterSeconds?: number } | null {
  try {
    const body: unknown = JSON.parse(error.message);
    if (typeof body !== "object" || body === null) return null;
    const out: { error?: string; retryAfterSeconds?: number } = {};
    if ("error" in body && typeof body.error === "string") out.error = body.error;
    if (
      "retryAfterSeconds" in body &&
      typeof body.retryAfterSeconds === "number" &&
      Number.isFinite(body.retryAfterSeconds)
    ) {
      out.retryAfterSeconds = Math.min(Math.max(Math.ceil(body.retryAfterSeconds), 1), 300);
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Turns whatever `useChat` reports into one designed message. `hadPartialReply`
 * is true when the failed turn already put some assistant text on screen, which
 * changes the wording: the visitor must know the text above is incomplete.
 * Raw error text never reaches the screen except our own short `{error}` bodies.
 */
export function classifyChatError(
  error: unknown,
  { hadPartialReply }: { hadPartialReply: boolean },
): ChatErrorInfo {
  if (error instanceof Error) {
    const body = bodyOf(error);
    if (body?.retryAfterSeconds !== undefined) {
      return {
        kind: "rate-limit",
        title: "Slow down a little",
        detail: `You've sent a lot of messages. You can try again in ${body.retryAfterSeconds} seconds.`,
        retryAfterSeconds: body.retryAfterSeconds,
      };
    }
    if (error.message === STREAM_ERROR_TEXT) {
      return {
        kind: "interrupted",
        title: "The reply was cut off",
        detail: hadPartialReply
          ? "Something went wrong while it was writing. The text above is incomplete."
          : "Something went wrong before it could answer.",
      };
    }
    // A failed fetch() is a TypeError ("Failed to fetch", Safari: "Load failed"),
    // and so is a body stream that is cut while being read.
    if (body === null && error instanceof TypeError) {
      return hadPartialReply
        ? {
            kind: "interrupted",
            title: "Connection lost mid-reply",
            detail: "The text above is incomplete. Check your connection and try again.",
          }
        : {
            kind: "network",
            title: "Couldn't reach the assistant",
            detail: "Your message wasn't sent. Check your connection and try again.",
          };
    }
    if (body?.error && body.error.length <= 200) {
      return { kind: "server", title: "The assistant can't answer right now", detail: body.error };
    }
  }
  return {
    kind: "server",
    title: "The assistant can't answer right now",
    detail: "Something went wrong on our side. Your message is still here.",
  };
}

export const UNANSWERED: ChatErrorInfo = {
  kind: "unanswered",
  title: "No reply yet",
  detail: "This message didn't get an answer.",
};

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
