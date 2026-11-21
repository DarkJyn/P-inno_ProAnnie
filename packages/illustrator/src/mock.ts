import type { VisualKind, VisualPlan } from "@proannie/contracts";

/** Sleep that resolves early (returns false) when the signal aborts. */
export function abortableDelay(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  if (ms <= 0) return Promise.resolve(true);
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(t);
      resolve(false);
    };
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Stream the fixture for plan.kind in small chunks (default 24 chars every 15 ms). Stops silently on abort. */
export async function* mockStream(
  plan: VisualPlan,
  fixtures: Record<VisualKind, string>,
  opts: { chunkSize?: number; delayMs?: number; signal?: AbortSignal } = {},
): AsyncIterable<string> {
  const { chunkSize = 24, delayMs = 15, signal } = opts;
  const text = fixtures[plan.kind] ?? "";
  const size = Math.max(1, chunkSize);
  for (let i = 0; i < text.length; i += size) {
    if (i > 0 && !(await abortableDelay(delayMs, signal))) return;
    if (signal?.aborted) return;
    yield text.slice(i, i + size);
  }
}
