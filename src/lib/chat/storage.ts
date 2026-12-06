import type { ChatUIMessage } from "./tools";
import { parseChatRequest } from "./validation";

/** localStorage key. Bump the suffix if the stored shape ever changes. */
export const STORAGE_KEY = "ekotrstika-chat-v1";

/**
 * Turns whatever is in storage back into messages. Storage is user-editable,
 * so it is treated as untrusted: anything unusable gives an empty chat.
 * Reuses the server's sanitiser so a restored chat is always one the API
 * accepts. A trailing assistant message is fine here (the user may have
 * refreshed after a reply), so a user message is appended temporarily to
 * satisfy the "last message is from the user" rule, then removed again.
 */
export function parseStoredMessages(raw: string | null): ChatUIMessage[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const probe = {
    messages: [
      ...data,
      { id: "probe", role: "user", parts: [{ type: "text", text: "x" }] },
    ],
  };
  const parsed = parseChatRequest(probe);
  if (!parsed.ok) return [];
  return parsed.messages.slice(0, -1);
}
