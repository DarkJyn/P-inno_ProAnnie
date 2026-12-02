// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { VisualPlan } from "@proannie/contracts";
import { ILLUSTRATION_INCOMPLETE, parseSSEChunk, useIllustration, type IllustrationState } from "@/stage/useIllustration";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const enc = new TextEncoder();
const sse = (ev: object) => enc.encode(`data: ${JSON.stringify(ev)}\n\n`);
const planA: VisualPlan = { topic: "A", ageBand: "5-6", kind: "cycle", keyIdea: "a" };
const planB: VisualPlan = { topic: "B", ageBand: "5-6", kind: "counting", keyIdea: "b" };

/** fetch giả: plan A stream treo mãi (sau 1 delta), plan B stream xong ngay. */
function fakeFetch() {
  const signals: Record<string, AbortSignal> = {};
  const fn = vi.fn(async (_url: string, init: RequestInit) => {
    const { plan } = JSON.parse(String(init.body)) as { plan: VisualPlan };
    const signal = init.signal as AbortSignal;
    signals[plan.topic] = signal;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        if (plan.topic === "A") {
          c.enqueue(sse({ delta: "root = Scene(\"A\"" }));
          signal.addEventListener("abort", () => c.error(new DOMException("aborted", "AbortError")));
        } else {
          c.enqueue(sse({ delta: "root = Scene(" }));
          c.enqueue(sse({ delta: "\"B\", [])" }));
          c.enqueue(sse({ done: true }));
          c.close();
        }
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
  });
  return { fn, signals };
}

function Probe({ plan, out }: { plan: VisualPlan | null; out: IllustrationState[] }) {
  out.push(useIllustration(plan));
  return null;
}

describe("parseSSEChunk", () => {
  it("giữ phần dư chưa trọn", () => {
    const r = parseSSEChunk('data: {"delta":"a"}\n\ndata: {"del');
    expect(r.events).toEqual([{ delta: "a" }]);
    expect(r.rest).toBe('data: {"del');
  });
});

describe("useIllustration", () => {
  it("plan mới → huỷ stream cũ, chỉ hiện hình mới; isStreaming về false khi done", async () => {
    const { fn, signals } = fakeFetch();
    vi.stubGlobal("fetch", fn);
    const out: IllustrationState[] = [];
    const { rerender } = render(<Probe plan={planA} out={out} />);
    await waitFor(() => expect(out.at(-1)!.text).toBe('root = Scene("A"'));
    expect(out.at(-1)!.isStreaming).toBe(true);
    expect(signals.A!.aborted).toBe(false);

    rerender(<Probe plan={planB} out={out} />);
    expect(signals.A!.aborted).toBe(true);
    await waitFor(() => expect(out.at(-1)!.isStreaming).toBe(false));
    expect(out.at(-1)!.text).toBe('root = Scene("B", [])');
    expect(out.at(-1)!.error).toBeNull();
    expect(out.some((s) => s.text.includes("A") && s.text.includes("B"))).toBe(false);
  });

  it("unmount → huỷ stream", async () => {
    const { fn, signals } = fakeFetch();
    vi.stubGlobal("fetch", fn);
    const out: IllustrationState[] = [];
    const { unmount } = render(<Probe plan={planA} out={out} />);
    await waitFor(() => expect(signals.A).toBeDefined());
    act(() => unmount());
    expect(signals.A!.aborted).toBe(true);
  });

  it("lỗi HTTP → error, giữ text cũ", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 500 })));
    const out: IllustrationState[] = [];
    render(<Probe plan={planA} out={out} />);
    await waitFor(() => expect(out.at(-1)!.error).toMatch(/500/));
    expect(out.at(-1)!.isStreaming).toBe(false);
  });
});

describe("useIllustration — seq & incomplete (#1, #11)", () => {
  /** plan A: 1 delta rồi treo; plan B: 1 delta, đóng KHÔNG có {done}. */
  function fetchFor(byTopic: Record<string, (c: ReadableStreamDefaultController<Uint8Array>, signal: AbortSignal) => void>) {
    return vi.fn(async (_url: string, init: RequestInit) => {
      const { plan } = JSON.parse(String(init.body)) as { plan: VisualPlan };
      const signal = init.signal as AbortSignal;
      const body = new ReadableStream<Uint8Array>({ start: (c) => byTopic[plan.topic]!(c, signal) });
      return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
    });
  }

  it("seq đổi đúng lúc delta đầu của plan mới tới (không sớm hơn)", async () => {
    let releaseB: (() => void) | null = null;
    vi.stubGlobal(
      "fetch",
      fetchFor({
        A: (c) => {
          c.enqueue(sse({ delta: "a" }));
          c.enqueue(sse({ done: true }));
          c.close();
        },
        B: (c) => {
          releaseB = () => {
            c.enqueue(sse({ delta: "b" }));
            c.enqueue(sse({ done: true }));
            c.close();
          };
        },
      }),
    );
    const out: IllustrationState[] = [];
    const { rerender } = render(<Probe plan={planA} out={out} />);
    await waitFor(() => expect(out.at(-1)!.isStreaming).toBe(false));
    const seqA = out.at(-1)!.seq;
    expect(out.at(-1)!.text).toBe("a");

    rerender(<Probe plan={planB} out={out} />);
    await waitFor(() => expect(releaseB).not.toBeNull());
    // chưa có delta mới → vẫn hình A, cùng seq
    expect(out.at(-1)!.text).toBe("a");
    expect(out.at(-1)!.seq).toBe(seqA);
    act(() => releaseB!());
    await waitFor(() => expect(out.at(-1)!.text).toBe("b"));
    expect(out.at(-1)!.seq).not.toBe(seqA);
    // mọi state có text "b" mang seq mới, mọi state có text "a" mang seq cũ
    for (const s of out) {
      if (s.text === "a") expect(s.seq).toBe(seqA);
      if (s.text === "b") expect(s.seq).not.toBe(seqA);
    }
  });

  it("SSE đóng mà không có {done} → error 'incomplete', giữ hình dở; retry() vẽ lại cùng plan", async () => {
    let calls = 0;
    const fn = fetchFor({
      B: (c) => {
        calls++;
        c.enqueue(sse({ delta: calls === 1 ? "root = Scene(" : 'root = Scene("B", [])' }));
        if (calls > 1) c.enqueue(sse({ done: true }));
        c.close();
      },
    });
    vi.stubGlobal("fetch", fn);
    const out: IllustrationState[] = [];
    render(<Probe plan={planB} out={out} />);
    await waitFor(() => expect(out.at(-1)!.error).toBe(ILLUSTRATION_INCOMPLETE));
    expect(out.at(-1)!.isStreaming).toBe(false);
    expect(out.at(-1)!.text).toBe("root = Scene(");

    act(() => out.at(-1)!.retry());
    await waitFor(() => expect(out.at(-1)!.text).toBe('root = Scene("B", [])'));
    await waitFor(() => expect(out.at(-1)!.isStreaming).toBe(false));
    expect(out.at(-1)!.error).toBeNull();
    expect(fn).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fn.mock.calls[1]![1].body)).plan).toEqual(planB);
  });
});

describe("useIllustration: kế hoạch đi kèm đúng hình đang hiện", () => {
  it("plan mới tới nhưng hình cũ còn hiện → `plan` vẫn là kế hoạch của hình cũ cho tới delta đầu", async () => {
    let releaseB: (() => void) | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        const { plan } = JSON.parse(String(init.body)) as { plan: VisualPlan };
        const body = new ReadableStream<Uint8Array>({
          start(c) {
            const go = () => {
              c.enqueue(sse({ delta: plan.topic.toLowerCase() }));
              c.enqueue(sse({ done: true }));
              c.close();
            };
            if (plan.topic === "A") go();
            else releaseB = go;
          },
        });
        return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
      }),
    );
    const out: IllustrationState[] = [];
    const { rerender } = render(<Probe plan={planA} out={out} />);
    await waitFor(() => expect(out.at(-1)!.text).toBe("a"));
    expect(out.at(-1)!.plan).toBe(planA);
    rerender(<Probe plan={planB} out={out} />);
    await waitFor(() => expect(releaseB).not.toBeNull());
    expect(out.at(-1)!.text).toBe("a");
    expect(out.at(-1)!.plan).toBe(planA);
    act(() => releaseB!());
    await waitFor(() => expect(out.at(-1)!.text).toBe("b"));
    expect(out.at(-1)!.plan).toBe(planB);
    for (const s of out) if (s.text === "a") expect(s.plan).toBe(planA);
  });
});
