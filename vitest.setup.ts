import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

// Tests never call the real AI API. Any test that reaches the network without
// stubbing `fetch` itself (the chat tests do, with a fake /api/chat) fails here
// loudly instead of silently spending quota or flaking on the network.
import { beforeEach, vi } from "vitest";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: unknown) => {
      throw new Error(`Unmocked fetch in a test: ${String(input)}. Stub fetch in the test.`);
    }),
  );
});
