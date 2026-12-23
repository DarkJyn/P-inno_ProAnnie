"use client";
/**
 * useIllustration(plan): POST /api/illustrate, đọc SSE từng phần, tích luỹ OpenUI Lang.
 * - Plan mới / unmount → huỷ stream cũ (AbortController); chỉ stream mới được ghi state.
 * - Giữ hình cũ tới khi delta đầu tiên của hình mới tới (không nháy trắng).
 * - `isStreaming` về false khi nhận `{done}` / `{error}` / stream đóng (Quiz mới bấm được).
 * - `seq` (mã hình) chỉ đổi khi delta đầu tiên của hình mới tới → VisualStage dùng làm `key` cho Renderer,
 *   để trạng thái Quiz/CountingObjects của hình cũ không lẫn sang hình mới.
 * - Stream đóng mà không có `{done}` → `error = ILLUSTRATION_INCOMPLETE`, giữ hình dở; `retry()` vẽ lại cùng plan.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { IllustrateEvent, VisualPlan } from "@proannie/contracts";

export const ILLUSTRATE_URL = "/api/illustrate";
/** `error` khi SSE đóng mà chưa nhận `{done}` (hình có thể dở dang). */
export const ILLUSTRATION_INCOMPLETE = "incomplete";

export interface IllustrationState {
  text: string;
  isStreaming: boolean;
  error: string | null;
  /** Mã của hình đang hiện; đổi khi hình mới bắt đầu tới. 0 = chưa có hình. */
  seq: number;
  /**
   * Kế hoạch đã sinh ra hình ĐANG HIỆN (không phải kế hoạch mới nhất): hình chỉ ghi khóa lấy nhãn và câu hỏi từ đây.
   * Kế hoạch mới tới mà hình cũ còn trên màn thì đây vẫn là kế hoạch cũ.
   */
  plan?: VisualPlan | null;
  /** Yêu cầu vẽ lại plan hiện tại (vd. sau khi stream bị cắt). */
  retry: () => void;
}

type StreamState = Omit<IllustrationState, "retry">;

/** Tách bộ đệm SSE thành các event đã đủ; trả phần dư chưa trọn. */
export function parseSSEChunk<T = IllustrateEvent>(buffer: string): { events: T[]; rest: string } {
  const events: T[] = [];
  const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = blocks.pop() ?? "";
  for (const block of blocks) {
    const data = block
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    try {
      events.push(JSON.parse(data) as T);
    } catch {
      /* event hỏng → bỏ qua */
    }
  }
  return { events, rest };
}

export async function streamIllustration(
  plan: VisualPlan,
  signal: AbortSignal,
  onEvent: (ev: IllustrateEvent) => void,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const res = await fetchImpl(ILLUSTRATE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plan }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const { events, rest } = parseSSEChunk(buf);
      buf = rest;
      for (const ev of events) onEvent(ev);
    }
    const tail = parseSSEChunk(buf + dec.decode() + "\n\n");
    for (const ev of tail.events) onEvent(ev);
  } finally {
    reader.releaseLock?.();
  }
}

const IDLE: StreamState = { text: "", isStreaming: false, error: null, seq: 0 };

export function useIllustration(plan: VisualPlan | null): IllustrationState {
  const [state, setState] = useState<StreamState>(IDLE);
  const [attempt, setAttempt] = useState(0);
  const seqRef = useRef(0);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  useEffect(() => {
    if (!plan) {
      setState(IDLE); // cất hình (bắt đầu bài làm-cùng-bé); stream cũ đã bị huỷ ở cleanup
      return;
    }
    const ac = new AbortController();
    const mySeq = ++seqRef.current;
    let acc = "";
    let first = true;
    let ended = false;
    setState((s) => ({ ...s, isStreaming: true, error: null }));
    const finish = (error: string | null = null) => {
      if (ac.signal.aborted || ended) return;
      ended = true;
      setState((s) => (first ? { ...s, isStreaming: false, error } : { text: acc, isStreaming: false, error, seq: mySeq, plan }));
    };
    streamIllustration(plan, ac.signal, (ev) => {
      if (ac.signal.aborted) return;
      if ("delta" in ev) {
        acc += ev.delta;
        first = false;
        setState({ text: acc, isStreaming: true, error: null, seq: mySeq, plan });
      } else if ("error" in ev) {
        finish(ev.error);
      } else if ("done" in ev) {
        finish();
      }
    })
      // stream đóng mà chưa có {done}/{error} → hình có thể dở dang
      .then(() => finish(ILLUSTRATION_INCOMPLETE))
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        finish((err as Error)?.message ?? String(err));
      });
    return () => ac.abort();
  }, [plan, attempt]);

  return useMemo(() => ({ ...state, retry }), [state, retry]);
}
