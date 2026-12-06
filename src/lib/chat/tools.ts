import { tool, type InferUITools, type UIMessage } from "ai";
import { summarizeUpstreamError } from "./errors";
import { LeadScoringError, leadInputSchema, scoreLead } from "./lead-score";

/**
 * The chat's server-side tools. The route passes `chatTools` to `streamText`;
 * the browser imports only the types (`ChatUIMessage`) so `part.input` and
 * `part.output` are typed without bundling any server code.
 *
 * Contract (also in the README):
 *   scoreLead(input: LeadInput) -> LeadScore, or throws LeadScoringError.
 */
export const chatTools = {
  scoreLead: tool({
    description:
      "Score how good a fit a visitor's order is, once they have told you what it is for and how many they want. " +
      "Do not guess the quantity or purpose: ask first. Returns a 0-100 score, a tier and the reasons.",
    inputSchema: leadInputSchema,
    execute: async (input) => runScoreLead(input),
  }),
};

/**
 * Only `LeadScoringError` messages are written for visitors and reach the
 * browser as `errorText`. Any other exception is a bug: log a one-line,
 * input-free summary and show a generic message instead.
 */
export function runScoreLead(input: Parameters<typeof scoreLead>[0]) {
  try {
    return scoreLead(input);
  } catch (error) {
    if (error instanceof LeadScoringError) throw error;
    console.error("[chat] scoreLead failed:", summarizeUpstreamError(error));
    throw new LeadScoringError("The lead check hit a problem. Please try again.");
  }
}

export type ChatTools = typeof chatTools;
export type ChatUIMessage = UIMessage<never, never, InferUITools<ChatTools>>;
