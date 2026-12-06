import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scoreLead } from "@/lib/chat/lead-score";
import { Chat } from "./Chat";

const enc = new TextEncoder();
const sse = (obj: unknown) => enc.encode(`data: ${JSON.stringify(obj)}\n\n`);

/** A fake /api/chat the test drives chunk by chunk, with tool-call chunks. */
function installFetch() {
  let ctrl!: ReadableStreamDefaultController<Uint8Array>;
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          ctrl = c;
        },
      });
      return Promise.resolve(
        new Response(stream, {
          headers: {
            "content-type": "text/event-stream",
            "x-vercel-ai-ui-message-stream": "v1",
          },
        }),
      );
    }),
  );
  return {
    send: (...chunks: unknown[]) => chunks.forEach((c) => ctrl.enqueue(sse(c))),
    end: () => {
      ctrl.enqueue(enc.encode("data: [DONE]\n\n"));
      ctrl.close();
    },
  };
}

const input = { purpose: "business", quantity: 60, timeline: "this-week", country: "DE" };
const card = () => screen.getByRole("group", { name: "Lead check" });

async function ask(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Your message"), "60 mugs for my cafe");
  await user.click(screen.getByRole("button", { name: "Send" }));
}

describe("Chat tool parts", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("walks input-streaming -> input-available -> output-available in one card, then the answer", async () => {
    const user = userEvent.setup();
    const srv = installFetch();
    render(<Chat />);
    await ask(user);
    await waitFor(() => expect(fetch).toHaveBeenCalled());

    srv.send(
      { type: "start" },
      { type: "start-step" },
      { type: "tool-input-start", toolCallId: "c1", toolName: "scoreLead" },
      { type: "tool-input-delta", toolCallId: "c1", inputTextDelta: '{"purpose":"business",' },
    );
    await waitFor(() => expect(card()).toHaveAttribute("data-state", "input-streaming"));
    const shell = card();

    srv.send({ type: "tool-input-available", toolCallId: "c1", toolName: "scoreLead", input });
    await waitFor(() => expect(card()).toHaveAttribute("data-state", "input-available"));
    expect(screen.getByText("Scoring this order…")).toBeInTheDocument();

    srv.send({ type: "tool-output-available", toolCallId: "c1", output: scoreLead(input as never) });
    await waitFor(() => expect(card()).toHaveAttribute("data-state", "output-available"));
    expect(card()).toBe(shell); // same node: it morphed, it was not swapped
    expect(screen.getByText("Hot lead")).toBeInTheDocument();

    srv.send(
      { type: "finish-step" },
      { type: "start-step" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "Great fit, let's get you to the owner." },
      { type: "text-end", id: "t1" },
      { type: "finish-step" },
      { type: "finish", finishReason: "stop" },
    );
    srv.end();
    expect(await screen.findByText(/Great fit/)).toBeInTheDocument();
    expect(screen.getAllByRole("group", { name: "Lead check" })).toHaveLength(1);
  });

  it("a failed tool shows the designed error card, the chat keeps working, and Try again resends", async () => {
    const user = userEvent.setup();
    const srv = installFetch();
    render(<Chat />);
    await ask(user);
    await waitFor(() => expect(fetch).toHaveBeenCalled());

    srv.send(
      { type: "start" },
      { type: "start-step" },
      { type: "tool-input-available", toolCallId: "c1", toolName: "scoreLead", input: { ...input, country: "US" } },
      { type: "tool-output-error", toolCallId: "c1", errorText: "We can't deliver to US yet, so this order can't be scored." },
      { type: "finish-step" },
      { type: "start-step" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "Sorry, we cannot deliver there yet." },
      { type: "text-end", id: "t1" },
      { type: "finish-step" },
      { type: "finish", finishReason: "stop" },
    );
    srv.end();

    await waitFor(() => expect(card()).toHaveAttribute("data-state", "output-error"));
    expect(screen.getByText(/can't deliver to US yet/)).toBeInTheDocument();
    expect(await screen.findByText(/Sorry, we cannot deliver/)).toBeInTheDocument();
    expect(screen.getByLabelText("Your message")).toBeEnabled();

    const retry = await screen.findByRole("button", { name: "Try again" });
    await waitFor(() => expect(retry).toBeEnabled());
    installFetch();
    await user.click(retry);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1)); // the new stub
  });
});
