import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SLOW_REPLY_MS } from "@/lib/chat/config";
import { STREAM_ERROR_TEXT } from "@/lib/chat/errors";
import { STORAGE_KEY } from "@/lib/chat/storage";
import { Chat } from "./Chat";

// Sabotage tests: each one breaks the network or the stream on purpose and
// asserts the visitor sees a designed error with a retry that works.

const enc = new TextEncoder();
const sse = (obj: unknown) => enc.encode(`data: ${JSON.stringify(obj)}\n\n`);
const HEADERS = {
  "content-type": "text/event-stream",
  "x-vercel-ai-ui-message-stream": "v1",
};

type Step = (url: string, init: RequestInit) => Promise<Response>;

/** A stream that sends `text`, then either finishes or breaks the way `end` says. */
function reply(text: string, end: "finish" | "error-part" | "cut" | "empty"): Response {
  const id = "t1";
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(sse({ type: "start" }));
      c.enqueue(sse({ type: "start-step" }));
      if (end !== "empty") {
        c.enqueue(sse({ type: "text-start", id }));
        c.enqueue(sse({ type: "text-delta", id, delta: text }));
      }
      if (end === "error-part") {
        c.enqueue(sse({ type: "error", errorText: STREAM_ERROR_TEXT }));
        c.close();
      } else if (end === "cut") {
        // The connection dies mid-body, as when Wi-Fi drops. error() discards
        // chunks still queued, so let the reader take them first, as a real
        // socket delivers the bytes it already received.
        setTimeout(() => c.error(new TypeError("network error")), 30);
      } else {
        if (end !== "empty") c.enqueue(sse({ type: "text-end", id }));
        c.enqueue(sse({ type: "finish-step" }));
        c.enqueue(sse({ type: "finish", finishReason: "stop" }));
        c.enqueue(enc.encode("data: [DONE]\n\n"));
        c.close();
      }
    },
  });
  return new Response(stream, { headers: HEADERS });
}

/** Each fetch call runs the next step; the last step repeats. */
function script(...steps: Step[]) {
  const calls: { messages: { role: string; parts: { text?: string }[] }[] }[] = [];
  const fetchMock = vi.fn((url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    const step = steps[Math.min(calls.length - 1, steps.length - 1)];
    return step(url, init);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

async function send(text: string) {
  const box = await screen.findByLabelText("Your message");
  fireEvent.change(box, { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

describe("Chat failure states", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("network down before send: designed error, says what is resent, retry works", async () => {
    const { calls, fetchMock } = script(
      () => Promise.reject(new TypeError("Failed to fetch")),
      () => Promise.resolve(reply("Back online.", "finish")),
    );
    render(<Chat />);
    await send("I need a gift");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't reach the assistant");
    expect(alert).toHaveTextContent("Will resend: “I need a gift”");
    expect(alert).not.toHaveTextContent("Failed to fetch");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Back online.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // Only the failed message went out again, not a growing conversation.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(calls[1].messages).toHaveLength(1);
    expect(screen.getAllByText("I need a gift")).toHaveLength(1);
  });

  it("error part mid-stream: partial text stays marked incomplete, retry replaces it", async () => {
    const { calls } = script(
      () => Promise.resolve(reply("Reed is a tall", "error-part")),
      () => Promise.resolve(reply("Reed is a wetland plant.", "finish")),
    );
    render(<Chat />);
    await send("What is reed?");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The reply was cut off");
    expect(alert).toHaveTextContent("The text above is incomplete");
    expect(alert).toHaveTextContent("Will answer again: “What is reed?”");
    expect(screen.getByText("Reed is a tall")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Reed is a wetland plant.")).toBeInTheDocument();
    expect(screen.queryByText("Reed is a tall")).not.toBeInTheDocument();
    expect(calls[1].messages.map((m) => m.role)).toEqual(["user"]);
  });

  it("connection killed mid-stream: says the connection was lost", async () => {
    script(() => Promise.resolve(reply("Half a sen", "cut")));
    render(<Chat />);
    await send("Hello");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Connection lost mid-reply");
    expect(screen.getByText("Half a sen")).toBeInTheDocument();
  });

  it("429: names the wait, keeps Try again disabled until it is over", async () => {
    script(
      () =>
        Promise.resolve(
          Response.json(
            { error: "Too many requests. Please wait 1 seconds and try again.", retryAfterSeconds: 1 },
            { status: 429, headers: { "Retry-After": "1" } },
          ),
        ),
      () => Promise.resolve(reply("Welcome back.", "finish")),
    );
    render(<Chat />);
    await send("Hi");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Slow down a little");
    const button = screen.getByRole("button", { name: /Try again/ });
    expect(button).toBeDisabled();

    await waitFor(() => expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled(), {
      timeout: 3000,
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Welcome back.")).toBeInTheDocument();
  });

  it("a double click on Try again sends one request", async () => {
    const { fetchMock } = script(
      () => Promise.reject(new TypeError("Failed to fetch")),
      () => Promise.resolve(reply("One answer.", "finish")),
    );
    render(<Chat />);
    await send("Hi");
    const retry = await screen.findByRole("button", { name: "Try again" });

    fireEvent.click(retry);
    fireEvent.click(retry);

    expect(await screen.findByText("One answer.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("a 500 with a non-JSON body shows the generic message, never the raw body", async () => {
    script(() =>
      Promise.resolve(new Response("<html>Internal Server Error at /srv/app.js:12</html>", { status: 500 })),
    );
    render(<Chat />);
    await send("Hi");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The assistant can't answer right now");
    expect(alert).not.toHaveTextContent("/srv/app.js");
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });

  it("an empty reply is not a dead end: 'No reply yet' with a retry", async () => {
    script(
      () => Promise.resolve(reply("", "empty")),
      () => Promise.resolve(reply("Now I answer.", "finish")),
    );
    render(<Chat />);
    await send("Anything?");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No reply yet");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Now I answer.")).toBeInTheDocument();
  });

  it("a conversation that ends on an unanswered message (refresh after a failure) offers a retry", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: "1", role: "user", parts: [{ type: "text", text: "Left hanging" }] }]),
    );
    script(() => Promise.resolve(reply("Sorry for the wait.", "finish")));
    render(<Chat />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Will answer again: “Left hanging”");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Sorry for the wait.")).toBeInTheDocument();
  });

  it("first run: greeting plus starter prompts that start the conversation", async () => {
    const { calls } = script(() => Promise.resolve(reply("Gladly.", "finish")));
    render(<Chat />);
    fireEvent.click(await screen.findByRole("button", { name: "What can you make from reed?" }));
    expect(await screen.findByText("Gladly.")).toBeInTheDocument();
    expect(calls[0].messages[0].parts[0].text).toBe("What can you make from reed?");
  });

  it("a slow reply says so after the threshold", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    script(() => new Promise<Response>(() => {})); // never answers
    render(<Chat />);
    await send("Hello");
    await screen.findByRole("button", { name: /stop/i });
    expect(screen.queryByText(/Taking longer than usual/)).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SLOW_REPLY_MS + 100);
    });
    expect(screen.getByText(/Taking longer than usual/)).toBeInTheDocument();
  });
});
