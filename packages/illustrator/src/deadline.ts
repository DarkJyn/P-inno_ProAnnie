/** Thrown when the model misses the first-token or overall deadline. */
export class GenerationTimeoutError extends Error {
  constructor(which: "first-token" | "overall", ms: number) {
    super(`illustrator ${which} timeout after ${ms} ms`);
    this.name = "GenerationTimeoutError";
  }
}

/**
 * Pass `src` through, but throw GenerationTimeoutError if the first non-empty chunk takes longer
 * than `firstTokenMs` or the whole stream longer than `totalMs` (measured from the call). Each
 * `next()` is raced against the timers, so even a generator that ignores its abort signal can't
 * stall us; `onTimeout` lets the caller abort the underlying model request. Stops quietly when
 * `signal` aborts.
 */
export async function* withDeadlines(
  src: AsyncIterable<string>,
  opts: { firstTokenMs: number; totalMs: number; signal?: AbortSignal; onTimeout?: () => void },
): AsyncIterable<string> {
  const { firstTokenMs, totalMs, signal, onTimeout } = opts;
  const start = Date.now();
  const it = src[Symbol.asyncIterator]();
  let gotToken = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    while (true) {
      if (signal?.aborted) return;
      const totalLeft = totalMs - (Date.now() - start);
      const firstLeft = gotToken ? Infinity : firstTokenMs - (Date.now() - start);
      const [wait, which, ms] =
        firstLeft < totalLeft ? [firstLeft, "first-token" as const, firstTokenMs] : [totalLeft, "overall" as const, totalMs];
      const res = await new Promise<IteratorResult<string> | "timeout" | "abort">((resolve, reject) => {
        timer = setTimeout(() => resolve("timeout"), Math.max(0, wait));
        onAbort = () => resolve("abort");
        signal?.addEventListener("abort", onAbort, { once: true });
        it.next().then(resolve, reject);
      }).finally(() => {
        clearTimeout(timer);
        if (onAbort) signal?.removeEventListener("abort", onAbort);
      });
      if (res === "abort") return;
      if (res === "timeout") {
        onTimeout?.();
        throw new GenerationTimeoutError(which, ms);
      }
      if (res.done) return;
      if (res.value) gotToken = true;
      yield res.value;
    }
  } finally {
    // Don't await: a generator stuck in an await would block us forever.
    void Promise.resolve(it.return?.()).catch(() => {});
  }
}
