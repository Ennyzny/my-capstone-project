import { anthropic } from "@ai-sdk/anthropic";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import {
  ANTHROPIC_OPTIONS,
  DEFAULT_MODEL_ID,
  MAX_OUTPUT_TOKENS,
  SYSTEM_PROMPT,
} from "@/lib/chat/config";
import { parseChatRequest } from "@/lib/chat/validation";

// A reply is cut off when the request reaches this limit (seconds).
export const maxDuration = 60;

function json(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(req: Request) {
  // TODO: per-IP rate limiting. Input size and output tokens are capped, but
  // anyone with the preview URL can still send unlimited requests on our key.
  //
  // The key stays on the server: it is read from the environment by the
  // Anthropic provider and never sent to, or bundled for, the browser.
  if (!process.env.ANTHROPIC_API_KEY) {
    return json("The chat is not configured.", 503);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json("Request body must be JSON.", 400);
  }

  // Validate first, before touching the model (CLAUDE.md rule 4).
  const parsed = parseChatRequest(body);
  if (!parsed.ok) return json(parsed.error, 400);

  const result = streamText({
    model: anthropic(process.env.CHAT_MODEL || DEFAULT_MODEL_ID),
    instructions: SYSTEM_PROMPT,
    messages: await convertToModelMessages(parsed.messages),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    providerOptions: { anthropic: ANTHROPIC_OPTIONS },
    // "Stop" in the browser aborts the fetch; this cancels the upstream call too.
    abortSignal: req.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      // Never forward provider error text (it can contain request details).
      onError: () => "Something went wrong. Please try again.",
    }),
  });
}
