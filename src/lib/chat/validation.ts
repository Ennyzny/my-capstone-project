import { LIMITS } from "./config";
import type { ChatUIMessage } from "./tools";

export type ChatRequestResult =
  | { ok: true; messages: ChatUIMessage[] }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validates and sanitises the body of POST /api/chat. Never trust the client:
 * the output only contains `user`/`assistant` messages made of plain text parts.
 *
 * - Non-text parts (reasoning, tool calls, anything else) are dropped.
 * - Messages with no text left are dropped. This matters after "Stop": a reply
 *   stopped before its first token is an empty assistant message, which the
 *   model API rejects.
 * - The last remaining message must come from the user.
 */
export function parseChatRequest(body: unknown): ChatRequestResult {
  if (!isRecord(body) || !Array.isArray(body.messages)) {
    return { ok: false, error: "Request must include a messages array." };
  }
  if (body.messages.length === 0) {
    return { ok: false, error: "Send at least one message." };
  }
  if (body.messages.length > LIMITS.maxMessages) {
    return {
      ok: false,
      error: `This conversation is too long (max ${LIMITS.maxMessages} messages). Start a new chat.`,
    };
  }

  const messages: ChatUIMessage[] = [];
  for (const raw of body.messages) {
    if (!isRecord(raw) || (raw.role !== "user" && raw.role !== "assistant")) {
      return { ok: false, error: "Invalid message." };
    }
    if (!Array.isArray(raw.parts)) {
      return { ok: false, error: "Invalid message." };
    }

    const texts: string[] = [];
    for (const part of raw.parts) {
      if (!isRecord(part) || part.type !== "text") continue;
      if (typeof part.text !== "string") {
        return { ok: false, error: "Invalid message." };
      }
      texts.push(part.text);
    }
    const text = texts.join("").trim();
    const max =
      raw.role === "user" ? LIMITS.maxUserChars : LIMITS.maxAssistantChars;
    if (text.length > max) {
      return {
        ok: false,
        error:
          raw.role === "user"
            ? `Messages can be at most ${LIMITS.maxUserChars} characters.`
            : "Invalid message.",
      };
    }
    if (text.length === 0) {
      if (raw.role === "user") {
        return { ok: false, error: "Message cannot be empty." };
      }
      continue; // empty/partial assistant reply: drop it
    }

    messages.push({
      id: typeof raw.id === "string" ? raw.id : crypto.randomUUID(),
      role: raw.role,
      parts: [{ type: "text", text }],
    });
  }

  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    return { ok: false, error: "The last message must come from the user." };
  }
  return { ok: true, messages };
}
