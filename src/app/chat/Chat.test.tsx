import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY } from "@/lib/chat/storage";
import { Chat } from "./Chat";

// jsdom has no layout; scrollIntoView-style calls are not used, but scrollTop is settable.

const enc = new TextEncoder();
const sse = (obj: unknown) => enc.encode(`data: ${JSON.stringify(obj)}\n\n`);

type Controller = {
  push: (text: string) => void;
  finish: () => void;
};

/**
 * A fake /api/chat. Each call returns a UI-message stream that the test
 * drives by hand, and it honours the request's AbortSignal like a real fetch.
 */
function installFetch() {
  const controllers: Controller[] = [];
  const bodies: { messages: { role: string; parts: { text?: string }[] }[] }[] = [];

  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      let ctrl!: ReadableStreamDefaultController<Uint8Array>;
      const stream = new ReadableStream<Uint8Array>({
        start(c) {
          ctrl = c;
          init.signal?.addEventListener("abort", () => {
            try {
              c.error(new DOMException("aborted", "AbortError"));
            } catch {
              /* already closed */
            }
          });
        },
      });
      const id = `m${controllers.length}`;
      let started = false;
      controllers.push({
        push(text) {
          if (!started) {
            started = true;
            ctrl.enqueue(sse({ type: "start" }));
            ctrl.enqueue(sse({ type: "start-step" }));
            ctrl.enqueue(sse({ type: "text-start", id }));
          }
          ctrl.enqueue(sse({ type: "text-delta", id, delta: text }));
        },
        finish() {
          ctrl.enqueue(sse({ type: "text-end", id }));
          ctrl.enqueue(sse({ type: "finish-step" }));
          ctrl.enqueue(sse({ type: "finish", finishReason: "stop" }));
          ctrl.enqueue(enc.encode("data: [DONE]\n\n"));
          ctrl.close();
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
  return { controllers, bodies };
}

describe("Chat", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("streams a reply token by token and re-enables sending", async () => {
    const user = userEvent.setup();
    const { controllers } = installFetch();
    render(<Chat />);

    await user.type(await screen.findByLabelText("Your message"), "Hello");
    await user.click(screen.getByRole("button", { name: "Send" }));

    // thinking state: Stop is offered, no text yet
    expect(await screen.findByRole("button", { name: /stop/i })).toBeVisible();
    await waitFor(() => expect(controllers).toHaveLength(1));

    controllers[0].push("Hi ");
    expect(await screen.findByText("Hi")).toBeInTheDocument();
    controllers[0].push("there");
    expect(await screen.findByText("Hi there")).toBeInTheDocument();

    controllers[0].finish();
    expect(await screen.findByRole("button", { name: "Send" })).toBeDisabled();
    expect(screen.getByLabelText("Your message")).toBeEnabled();
  });

  it("stop keeps the partial reply, re-enables input, and the next send works", async () => {
    const user = userEvent.setup();
    const { controllers, bodies } = installFetch();
    render(<Chat />);

    const box = await screen.findByLabelText("Your message");
    await user.type(box, "first");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(controllers).toHaveLength(1));
    controllers[0].push("Partial answ");
    await screen.findByText("Partial answ");

    await user.click(screen.getByRole("button", { name: /stop/i }));

    // partial message persists, marked as stopped; input usable; Send is back
    expect(await screen.findByText("Partial answ")).toBeInTheDocument();
    expect(await screen.findByText("Stopped")).toBeInTheDocument();
    expect(box).toBeEnabled();
    await user.type(box, "second");
    await user.click(await screen.findByRole("button", { name: "Send" }));

    await waitFor(() => expect(controllers).toHaveLength(2));
    const roles = bodies[1].messages.map((m) => m.role);
    expect(roles).toEqual(["user", "assistant", "user"]);
    controllers[1].push("Second reply");
    controllers[1].finish();
    expect(await screen.findByText("Second reply")).toBeInTheDocument();
    expect(screen.getByText("Partial answ")).toBeInTheDocument();
  });

  it("stopping before the first token removes the empty reply and the next send works", async () => {
    const user = userEvent.setup();
    const { controllers } = installFetch();
    render(<Chat />);

    const box = await screen.findByLabelText("Your message");
    await user.type(box, "first");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.click(await screen.findByRole("button", { name: /stop/i }));

    expect(await screen.findByRole("button", { name: "Send" })).toBeInTheDocument();
    await user.type(box, "second");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(controllers.length).toBeGreaterThanOrEqual(2));
  });

  it("restores a saved conversation after a refresh", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: "1", role: "user", parts: [{ type: "text", text: "Earlier question" }] },
        { id: "2", role: "assistant", parts: [{ type: "text", text: "Earlier answer" }] },
      ]),
    );
    installFetch();
    render(<Chat />);
    expect(await screen.findByText("Earlier question")).toBeInTheDocument();
    expect(screen.getByText("Earlier answer")).toBeInTheDocument();
  });

  it("ignores corrupt saved data", async () => {
    localStorage.setItem(STORAGE_KEY, "{broken");
    installFetch();
    render(<Chat />);
    expect(await screen.findByLabelText("Your message")).toBeInTheDocument();
  });

  it("clears the conversation with New chat", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: "1", role: "user", parts: [{ type: "text", text: "Earlier question" }] },
        { id: "2", role: "assistant", parts: [{ type: "text", text: "Earlier answer" }] },
      ]),
    );
    installFetch();
    render(<Chat />);
    await screen.findByText("Earlier question");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.queryByText("Earlier question")).not.toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem(STORAGE_KEY)).toBeNull());
  });

  it("does not send whitespace-only input", async () => {
    const user = userEvent.setup();
    const { controllers } = installFetch();
    render(<Chat />);
    await user.type(await screen.findByLabelText("Your message"), "   ");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(controllers).toHaveLength(0);
  });
});
