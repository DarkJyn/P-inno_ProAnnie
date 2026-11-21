"use client";
/**
 * useIllustration(plan): POST /api/illustrate, đọc SSE từng phần, tích luỹ OpenUI Lang.
 * - Plan mới / unmount → huỷ stream cũ (AbortController); chỉ stream mới được ghi state.
 * - Giữ hình cũ tới khi delta đầu tiên của hình mới tới (không nháy trắng).
 * - `isStreaming` về false khi nhận `{done}` / `{error}` / stream đóng (Quiz mới bấm được).
 */
import { useEffect, useState } from "react";
import type { IllustrateEvent, VisualPlan } from "@proannie/contracts";

export const ILLUSTRATE_URL = "/api/illustrate";

export interface IllustrationState {
  text: string;
  isStreaming: boolean;
  error: string | null;
}

/** Tách bộ đệm SSE thành các event đã đủ; trả phần dư chưa trọn. */
export function parseSSEChunk(buffer: string): { events: IllustrateEvent[]; rest: string } {
  const events: IllustrateEvent[] = [];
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
      events.push(JSON.parse(data) as IllustrateEvent);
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

const IDLE: IllustrationState = { text: "", isStreaming: false, error: null };

export function useIllustration(plan: VisualPlan | null): IllustrationState {
  const [state, setState] = useState<IllustrationState>(IDLE);

  useEffect(() => {
    if (!plan) return;
    const ac = new AbortController();
    let acc = "";
    let first = true;
    let ended = false;
    setState((s) => ({ ...s, isStreaming: true, error: null }));
    const finish = (error: string | null = null) => {
      if (ac.signal.aborted || ended) return;
      ended = true;
      setState((s) => ({ text: first ? s.text : acc, isStreaming: false, error }));
    };
    streamIllustration(plan, ac.signal, (ev) => {
      if (ac.signal.aborted) return;
      if ("delta" in ev) {
        acc += ev.delta;
        first = false;
        setState({ text: acc, isStreaming: true, error: null });
      } else if ("error" in ev) {
        finish(ev.error);
      } else if ("done" in ev) {
        finish();
      }
    })
      .then(() => finish())
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        finish((err as Error)?.message ?? String(err));
      });
    return () => ac.abort();
  }, [plan]);

  return state;
}
