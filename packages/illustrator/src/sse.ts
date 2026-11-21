import type { IllustrateEvent } from "@proannie/contracts";

const enc = new TextEncoder();
const line = (ev: IllustrateEvent) => enc.encode(`data: ${JSON.stringify(ev)}\n\n`);

/** Wrap a text stream as `text/event-stream` bytes: `{delta}`… then `{done:true}`, or `{error}` on throw. */
export function toSSE(iter: AsyncIterable<string>): ReadableStream<Uint8Array> {
  const it = iter[Symbol.asyncIterator]();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await it.next();
        if (done) {
          controller.enqueue(line({ done: true }));
          controller.close();
        } else if (value) {
          controller.enqueue(line({ delta: value }));
        }
      } catch (e) {
        controller.enqueue(line({ error: e instanceof Error ? e.message : String(e) }));
        controller.close();
      }
    },
    async cancel() {
      await it.return?.();
    },
  });
}
