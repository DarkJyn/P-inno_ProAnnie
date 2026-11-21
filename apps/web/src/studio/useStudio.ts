"use client";
/**
 * useStudio: gửi câu hỏi chữ tới /api/studio, đọc SSE (meta → text → plan → ui → done) và giữ danh sách lượt hỏi.
 * Mỗi lượt lưu mốc thời gian (ms từ lúc gửi) để Inspector chứng minh: chữ/hình đến dần, không chờ trọn.
 * Một lượt chạy tại một thời điểm; `stop()` huỷ stream (AbortController) và giữ nguyên phần đã có.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { AgeBand, VisualPlan } from "@proannie/contracts";
import { parseSSEChunk } from "@/stage/useIllustration";
import { STUDIO_URL, type StudioEvent, type StudioSource } from "./events";

export type TurnStage = "thinking" | "writing" | "drawing" | "done" | "error";

export interface TurnTimings {
  /** Chữ đầu tiên của Annie. */
  textAt?: number;
  /** Kế hoạch hình (VisualPlan) sẵn sàng. */
  planAt?: number;
  /** Mẩu OpenUI Lang đầu tiên. */
  uiAt?: number;
  doneAt?: number;
}

export interface QuizTap {
  choice: string;
  correct: boolean | null;
}

export interface Turn {
  id: number;
  question: string;
  ageBand: AgeBand;
  stage: TurnStage;
  source?: StudioSource;
  model?: string;
  fallback?: boolean;
  reply: string;
  /** undefined = chưa có; null = câu hỏi không cần hình. */
  plan: VisualPlan | null | undefined;
  program: string;
  t: TurnTimings;
  error?: string;
  quiz: QuizTap[];
  /** Kích thước HTML của hình đã vẽ (byte), đo sau khi xong. */
  domBytes?: number;
}

type Action =
  | { type: "start"; turn: Turn }
  | { type: "event"; id: number; ev: StudioEvent; at: number }
  | { type: "fail"; id: number; message: string; at: number }
  | { type: "quiz"; id: number; tap: QuizTap }
  | { type: "measure"; id: number; domBytes: number };

export function applyEvent(turn: Turn, ev: StudioEvent, at: number): Turn {
  switch (ev.t) {
    case "meta":
      return { ...turn, source: ev.source, model: ev.model, fallback: ev.fallback };
    case "text":
      return {
        ...turn,
        reply: turn.reply + ev.d,
        stage: turn.stage === "thinking" ? "writing" : turn.stage,
        t: { ...turn.t, textAt: turn.t.textAt ?? at },
      };
    case "plan":
      return {
        ...turn,
        plan: ev.plan,
        stage: ev.plan ? "drawing" : turn.stage,
        t: { ...turn.t, planAt: at },
      };
    case "ui":
      return { ...turn, program: turn.program + ev.d, stage: "drawing", t: { ...turn.t, uiAt: turn.t.uiAt ?? at } };
    case "done":
      return turn.stage === "error" ? turn : { ...turn, stage: "done", t: { ...turn.t, doneAt: at } };
    case "error":
      return { ...turn, stage: "error", error: ev.message, t: { ...turn.t, doneAt: at } };
  }
}

function reducer(turns: Turn[], a: Action): Turn[] {
  switch (a.type) {
    case "start":
      return [...turns, a.turn];
    case "event":
      return turns.map((t) => (t.id === a.id ? applyEvent(t, a.ev, a.at) : t));
    case "fail":
      return turns.map((t) => (t.id === a.id ? applyEvent(t, { t: "error", message: a.message }, a.at) : t));
    case "quiz":
      return turns.map((t) => (t.id === a.id ? { ...t, quiz: [...t.quiz, a.tap] } : t));
    case "measure":
      return turns.map((t) => (t.id === a.id && t.domBytes !== a.domBytes ? { ...t, domBytes: a.domBytes } : t));
  }
}

export async function fetchStudioStream(
  body: { question: string; ageBand: AgeBand },
  opts: { signal: AbortSignal; mock?: boolean; fetchImpl?: typeof fetch },
  onEvent: (ev: StudioEvent) => void,
): Promise<void> {
  const res = await (opts.fetchImpl ?? fetch)(opts.mock ? `${STUDIO_URL}?mock=1` : STUDIO_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: opts.signal,
  });
  if (!res.ok || !res.body) throw new Error(res.status === 429 ? "Hỏi nhanh quá, chờ chút nhé" : `HTTP ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const { events, rest } = parseSSEChunk<StudioEvent>(buf);
      buf = rest;
      for (const ev of events) onEvent(ev);
    }
    for (const ev of parseSSEChunk<StudioEvent>(buf + dec.decode() + "\n\n").events) onEvent(ev);
  } finally {
    reader.releaseLock?.();
  }
}

export interface Studio {
  turns: Turn[];
  busy: boolean;
  send: (question: string, ageBand: AgeBand, opts?: { mock?: boolean }) => number | null;
  stop: () => void;
  recordQuiz: (id: number, tap: QuizTap) => void;
  measure: (id: number, domBytes: number) => void;
}

export function useStudio(): Studio {
  const [turns, dispatch] = useReducer(reducer, []);
  const nextId = useRef(1);
  const active = useRef<{ id: number; ac: AbortController } | null>(null);
  const busyRef = useRef(false);
  const [busy, setBusyState] = useState(false);

  const setBusy = (b: boolean) => {
    busyRef.current = b;
    setBusyState(b);
  };

  const send = useCallback<Studio["send"]>((question, ageBand, opts) => {
    const q = question.trim();
    if (!q || busyRef.current) return null;
    const id = nextId.current++;
    const ac = new AbortController();
    active.current = { id, ac };
    const t0 = performance.now();
    const at = () => Math.round(performance.now() - t0);
    dispatch({ type: "start", turn: { id, question: q, ageBand, stage: "thinking", reply: "", plan: undefined, program: "", t: {}, quiz: [] } });
    setBusy(true);
    let ended = false;
    fetchStudioStream({ question: q, ageBand }, { signal: ac.signal, mock: opts?.mock }, (ev) => {
      if (ac.signal.aborted) return;
      if (ev.t === "done" || ev.t === "error") ended = true;
      dispatch({ type: "event", id, ev, at: at() });
    })
      .then(() => {
        if (!ended && !ac.signal.aborted) dispatch({ type: "fail", id, message: "Kết nối bị ngắt giữa chừng", at: at() });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) dispatch({ type: "fail", id, message: (e as Error)?.message ?? String(e), at: at() });
      })
      .finally(() => {
        if (active.current?.id === id) {
          active.current = null;
          setBusy(false);
        }
      });
    return id;
  }, []);

  const stop = useCallback(() => {
    const a = active.current;
    if (!a) return;
    a.ac.abort();
    active.current = null;
    dispatch({ type: "fail", id: a.id, message: "Đã dừng", at: 0 });
    setBusy(false);
  }, []);

  useEffect(() => () => active.current?.ac.abort(), []);

  const recordQuiz = useCallback((id: number, tap: QuizTap) => dispatch({ type: "quiz", id, tap }), []);
  const measure = useCallback((id: number, domBytes: number) => dispatch({ type: "measure", id, domBytes }), []);

  return { turns, busy, send, stop, recordQuiz, measure };
}
