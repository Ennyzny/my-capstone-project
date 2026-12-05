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
