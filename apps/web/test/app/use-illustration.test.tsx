// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { VisualPlan } from "@proannie/contracts";
import { parseSSEChunk, useIllustration, type IllustrationState } from "@/stage/useIllustration";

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
