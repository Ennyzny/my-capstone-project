import { createGroq } from "@ai-sdk/groq";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  smoothStream,
  streamText,
  toUIMessageStream,
} from "ai";
import {
  DEFAULT_MODEL_ID,
  GROQ_OPTIONS,
  LIMITS,
  MAX_OUTPUT_TOKENS,
  SMOOTH_STREAM,
  SYSTEM_PROMPT,
} from "@/lib/chat/config";
import { summarizeUpstreamError } from "@/lib/chat/errors";
import { clientKey, createRateLimiter } from "@/lib/chat/rate-limit";
import { LeadScoringError } from "@/lib/chat/lead-score";
import { chatTools } from "@/lib/chat/tools";
import { parseChatRequest } from "@/lib/chat/validation";

// `baseURL` is only for tests and proxies; unset means Groq's own endpoint.
const groq = createGroq({ baseURL: process.env.GROQ_BASE_URL || undefined });

// A reply is cut off when the request reaches this limit (seconds).
export const maxDuration = 60;

const perMinute =
  Number.parseInt(process.env.CHAT_RATE_LIMIT_PER_MIN ?? "", 10) ||
  LIMITS.rateLimitPerMinute;

// Best effort: counters live in this server instance's memory (rate-limit.ts).
const limiter = createRateLimiter({ limit: perMinute, windowMs: 60_000 });

function json(error: string, status: number, headers?: HeadersInit) {
  return Response.json({ error }, { status, headers });
}

export async function POST(req: Request) {
  // The key stays on the server: it is read from the environment by the
  // Groq provider and never sent to, or bundled for, the browser.
  if (!process.env.GROQ_API_KEY) {
    return json("The chat is not configured.", 503);
  }

  // Cheapest check first, before reading the body or touching the model.
  const limit = limiter.check(clientKey(req.headers));
  if (!limit.ok) {
    return json(
      `Too many requests. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
      429,
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json("Request body must be JSON.", 400);
  }

  // Validate before touching the model (CLAUDE.md rule 4).
  const parsed = parseChatRequest(body);
  if (!parsed.ok) return json(parsed.error, 400);

  const result = streamText({
    model: groq(process.env.CHAT_MODEL || DEFAULT_MODEL_ID),
    instructions: SYSTEM_PROMPT,
    messages: await convertToModelMessages(parsed.messages),
    tools: chatTools,
    // Step 1: the model calls a tool. Step 2: it answers from the result.
    // The third step is a spare for one retry; it also bounds the loop.
    stopWhen: isStepCount(3),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    providerOptions: { groq: GROQ_OPTIONS },
    experimental_transform: smoothStream(SMOOTH_STREAM),
    // "Stop" in the browser aborts the fetch; this cancels the upstream call too.
    abortSignal: req.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      // The model's reasoning text is never shown, so it is not sent either.
      sendReasoning: false,
      // Never forward provider error text (it can contain request details).
      // The cause goes to the server log only, in a redacted one-line form.
      // This also handles failed tool calls (the SDK redacts them through it
      // while `onError` is set): only a `LeadScoringError`, whose message is
      // written for visitors, is passed on; bad model arguments and bugs are not.
      onError: (error) => {
        if (error instanceof LeadScoringError) return error.message;
        console.error("[chat] model call failed:", summarizeUpstreamError(error));
        return "Something went wrong. Please try again.";
      },
    }),
  });
}
