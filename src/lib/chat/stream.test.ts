import { describe, expect, it, vi } from "vitest";
import { catchStreamErrors } from "./stream";

async function drain<T>(stream: ReadableStream<T>): Promise<T[]> {
  const out: T[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out;
    out.push(value);
  }
}

describe("catchStreamErrors", () => {
  it("passes every chunk through when nothing fails", async () => {
    const source = new ReadableStream<string>({
      start(c) {
        c.enqueue("a");
        c.enqueue("b");
        c.close();
      },
    });
    const onError = vi.fn(() => "E");
    expect(await drain(catchStreamErrors(source, onError))).toEqual(["a", "b"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("keeps the chunks before a failure, then ends with one error chunk and closes", async () => {
    let n = 0;
    const source = new ReadableStream<string>({
      pull(c) {
        if (n++ < 2) c.enqueue(`chunk${n}`);
        else throw new Error("socket hang up");
      },
    });
    const onError = vi.fn((e: unknown) => `ERR:${(e as Error).message}`);
    expect(await drain(catchStreamErrors(source, onError))).toEqual([
      "chunk1",
      "chunk2",
      "ERR:socket hang up",
    ]);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("handles a failure before the first chunk", async () => {
    const source = new ReadableStream<string>({
      pull() {
        throw new Error("early");
      },
    });
    expect(await drain(catchStreamErrors(source, () => "E"))).toEqual(["E"]);
  });

  it("ends quietly when onError returns undefined (the visitor left)", async () => {
    const source = new ReadableStream<string>({
      pull() {
        throw new Error("aborted");
      },
    });
    expect(await drain(catchStreamErrors(source, () => undefined))).toEqual([]);
  });

  it("cancelling the result cancels the source (Stop reaches the model call)", async () => {
    const cancel = vi.fn();
    const source = new ReadableStream<string>({ pull: () => new Promise(() => {}), cancel });
    const onError = vi.fn(() => "E");
    const guarded = catchStreamErrors(source, onError);
    await guarded.cancel("user pressed stop");
    expect(cancel).toHaveBeenCalledWith("user pressed stop");
    expect(onError).not.toHaveBeenCalled();
  });
});
