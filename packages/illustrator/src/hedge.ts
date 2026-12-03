/**
 * Hedged generation: start the primary model; if it has produced no text after `afterMs` (or fails / ends
 * empty before its first text), start the backup model too and stream whichever produces text first.
 * The loser is aborted. Once a source has started streaming it is never swapped: a failure after its
 * first chunk is thrown to the caller (which shows the fallback picture).
 */
export type Source = (signal: AbortSignal) => AsyncIterable<string>;

type First = { ok: true; chunk: string } | { ok: false; error: unknown };

/** Pull until the first non-empty chunk. An iterator that ends without one counts as a failure. */
async function firstChunk(it: AsyncIterator<string>): Promise<First> {
  try {
    while (true) {
      const r = await it.next();
      if (r.done) return { ok: false, error: new Error("model returned no text") };
      if (r.value) return { ok: true, chunk: r.value };
    }
  } catch (error) {
    return { ok: false, error };
  }
}

export async function* hedge(
  primary: Source,
  backup: Source,
  opts: { afterMs: number; signal?: AbortSignal; onBackup?: (reason: "slow" | "error") => void },
): AsyncIterable<string> {
  const pc = new AbortController();
  const bc = new AbortController();
  const stopAll = () => {
    pc.abort();
    bc.abort();
  };
  opts.signal?.addEventListener("abort", stopAll, { once: true });
  if (opts.signal?.aborted) stopAll();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const its: AsyncIterator<string>[] = [];
  try {
    const pIt = primary(pc.signal)[Symbol.asyncIterator]();
    its.push(pIt);
    const pFirst = firstChunk(pIt);
    const early = await Promise.race([pFirst, new Promise<"slow">((resolve) => (timer = setTimeout(() => resolve("slow"), opts.afterMs)))]);
    clearTimeout(timer);
    let winner: AsyncIterator<string>;
    let chunk: string;
    if (early !== "slow" && early.ok) {
      winner = pIt;
      chunk = early.chunk;
    } else {
      if (opts.signal?.aborted) return;
      opts.onBackup?.(early === "slow" ? "slow" : "error");
      const bIt = backup(bc.signal)[Symbol.asyncIterator]();
      its.push(bIt);
      const tag = (who: "p" | "b", p: Promise<First>) => p.then((r) => ({ who, r }));
      let pending = [tag("b", firstChunk(bIt)), ...(early === "slow" ? [tag("p", pFirst)] : [])];
      let got: { who: "p" | "b"; r: First };
      while (true) {
        got = await Promise.race(pending);
        if (got.r.ok || pending.length === 1) break;
        const lost = got.who;
        pending = pending.filter((_, i) => (lost === "b" ? i !== 0 : i === 0));
      }
      if (!got.r.ok) throw got.r.error;
      winner = got.who === "p" ? pIt : bIt;
      chunk = got.r.chunk;
      (got.who === "p" ? bc : pc).abort();
    }
    yield chunk;
    while (true) {
      const r = await winner.next();
      if (r.done) return;
      yield r.value;
    }
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", stopAll);
    stopAll();
    // Don't await: a generator stuck in an await would block us forever.
    for (const it of its) void Promise.resolve(it.return?.()).catch(() => {});
  }
}
