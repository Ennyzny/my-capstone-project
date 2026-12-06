/**
 * Passes a stream through unchanged, but if reading it throws (the model API
 * dropped the connection mid-reply), ends it with one error chunk instead of
 * letting the HTTP response break. The browser then gets a normal error part
 * it can describe ("the reply was cut off"), not a dead socket it can only
 * call "connection lost", and the cause is logged once on the server.
 *
 * Pure: no React, no Next. `onError` returns the chunk to send (and may log),
 * or `undefined` to just end the stream quietly (the visitor left, so there is
 * nobody to tell). If the consumer cancels (Stop, closed tab), the source is
 * cancelled too and no error chunk is produced.
 */
export function catchStreamErrors<T>(
  source: ReadableStream<T>,
  onError: (error: unknown) => T | undefined,
): ReadableStream<T> {
  const reader = source.getReader();
  let cancelled = false;
  return new ReadableStream<T>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (cancelled) return;
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        if (cancelled) return;
        const chunk = onError(error);
        if (chunk !== undefined) controller.enqueue(chunk);
        controller.close();
      }
    },
    cancel(reason) {
      cancelled = true;
      return reader.cancel(reason);
    },
  });
}
