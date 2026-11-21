"use client";
/**
 * useTalk(): nối VoiceSession (Gemini Live hoặc mock) ↔ sân khấu hình ↔ Annie.
 *
 * - Tạo phiên lúc mount (tải sẵn token + SDK) — CHỈ khi phụ huynh đã đồng ý (consentGiven); chưa đồng ý
 *   thì không mint token (TalkScreen sẽ chuyển về trang đồng ý). `start()` chỉ gọi trong handler cú chạm.
 * - Nút mic: idle/error → start; speaking/thinking → interrupt (huỷ câu trả lời); connecting → stop (về idle);
 *   listening (live) → stop.
 * - showVisual → plan mới (useIllustration huỷ stream cũ) + reset focusStep.
 * - VoiceState → AnnieState: connecting→thinking, error→idle; "happy" ~2 s sau khi bé chọn đúng.
 * - Annie đang nói → tắt "chạm để nghe" của EduKit (không chồng tiếng).
 * - waitingForChild → gợi ý nhẹ "Annie đang chờ bé nói tiếp…"; safetyRedirect → tín hiệu trung tính
 *   (Annie mời hỏi chuyện khác, không báo lỗi).
 * - Mic bị từ chối → `typingFallback()` chuyển sang chế độ gõ chữ (phiên mock).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { VisualPlan } from "@proannie/contracts";
import { isQuizAnswerEvent, setTapToHearSuppressed, type AnnieState } from "@proannie/edukit";
import { createVoiceSession, type VoiceErrorCode, type VoiceSession, type VoiceState } from "@/voice";
import { useIllustration, type IllustrationState } from "@/stage/useIllustration";
import { consentGiven } from "./consent";

export const HAPPY_MS = 2000;

export interface TalkError {
  code: VoiceErrorCode | "illustrate";
  message: string;
}

/** Gợi ý nhẹ (không phải lỗi) hiện cạnh Annie. */
export type TalkCue = "waiting" | "redirect" | null;

export interface UseTalkOptions {
  forceMock?: boolean;
  /** Test hook: thay createVoiceSession. */
  createSession?: (opts: { forceMock?: boolean }) => Promise<VoiceSession>;
}

export interface Talk {
  ready: boolean;
  mode: "live" | "mock" | null;
  voiceState: VoiceState;
  annieState: AnnieState;
  plan: VisualPlan | null;
  focusStep: number | null;
  illustration: IllustrationState;
  /** Lời Annie gần nhất (ngắn gọn) cho phụ đề. */
  caption: string;
  childText: string;
  error: TalkError | null;
  cue: TalkCue;
  /** Bấm nút mic: bắt đầu / ngắt lời / tạm dừng. Gọi trực tiếp trong onClick. */
  pressMic(): void;
  /** Chạm Annie: ngắt lời nếu Annie đang nói. */
  interrupt(): void;
  ask(text: string): void;
  onStageAction(ev: unknown): void;
  typingFallback(): void;
  dismissError(): void;
}

export function mapAnnieState(v: VoiceState, happy: boolean): AnnieState {
  if (happy) return "happy";
  switch (v) {
    case "connecting":
      return "thinking";
    case "error":
      return "idle";
    default:
      return v;
  }
}

/** Phụ đề ngắn: câu Annie đang nói (câu cuối; câu cuối quá ngắn thì kèm câu trước), tối đa ~`max` ký tự. */
export function shortCaption(text: string, max = 66): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const sentences = (t.match(/[^.!?…]+[.!?…]*/g) ?? [t]).map((x) => x.trim()).filter(Boolean);
  let out = sentences.pop() ?? t;
  while (sentences.length && out.length < 24) {
    const prev = sentences.pop()!;
    if (prev.length + 1 + out.length > max) break;
    out = `${prev} ${out}`;
  }
  return out.length > max ? out.slice(0, max - 1).trimEnd() + "…" : out;
}

function cancelBrowserSpeechForAnnie() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
}

export function useTalk(opts: UseTalkOptions = {}): Talk {
  const factory = opts.createSession ?? createVoiceSession;
  const [forceMock, setForceMock] = useState(!!opts.forceMock);
  const sessionRef = useRef<VoiceSession | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"live" | "mock" | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [plan, setPlan] = useState<VisualPlan | null>(null);
  const [focusStep, setFocusStep] = useState<number | null>(null);
  const [caption, setCaption] = useState("");
  const [childText, setChildText] = useState("");
  const [error, setError] = useState<TalkError | null>(null);
  const [happy, setHappy] = useState(false);
  const [cue, setCue] = useState<TalkCue>(null);
  const happyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const illustration = useIllustration(plan);

  useEffect(() => {
    let alive = true;
    const offs: Array<() => void> = [];
    setReady(false);
    if (!consentGiven()) return;
    factory({ forceMock }).then((s) => {
      if (!alive) {
        s.stop();
        return;
      }
      sessionRef.current = s;
      setMode(s.mode);
      offs.push(
        s.on("state", (st) => {
          // Đồng bộ (trước khi mock gọi speechSynthesis.speak): tắt "chạm để nghe" + giọng EduKit đang đọc.
          const speaking = st === "speaking";
          setTapToHearSuppressed(speaking);
          if (speaking) cancelBrowserSpeechForAnnie();
          setVoiceState(st);
          if (st === "speaking" || st === "thinking") setCue(null);
        }),
        s.on("waitingForChild", () => setCue("waiting")),
        s.on("safetyRedirect", () => setCue("redirect")),
        s.on("showVisual", (p) => {
          setFocusStep(null);
          setPlan(p);
        }),
        s.on("focusStep", (n) => setFocusStep(n)),
        s.on("transcript", (t) => {
          if (t.role === "child") setCue((c) => (c === "waiting" ? null : c));
          if (t.role === "annie") setCaption(shortCaption(t.text));
          else {
            setChildText(t.text);
            setCaption("");
          }
        }),
        s.on("error", (e) => setError({ code: e.code, message: e.message })),
      );
      setReady(true);
    });
    return () => {
      alive = false;
      for (const off of offs) off();
      sessionRef.current?.stop();
      sessionRef.current = null;
      setTapToHearSuppressed(false);
    };
    // factory cố định theo vòng đời trang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceMock]);

  useEffect(() => {
    if (illustration.error) setError({ code: "illustrate", message: illustration.error });
  }, [illustration.error]);

  useEffect(
    () => () => {
      if (happyTimer.current) clearTimeout(happyTimer.current);
    },
    [],
  );

  const interrupt = useCallback(() => {
    sessionRef.current?.interrupt();
  }, []);

  const pressMic = useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    setError(null);
    if (voiceState === "speaking" || voiceState === "thinking") {
      s.interrupt();
      return;
    }
    if (voiceState === "connecting") {
      // Bé đổi ý khi đang kết nối → huỷ, về idle ngay (không chờ sự kiện state).
      s.stop();
      setVoiceState("idle");
      return;
    }
    if (voiceState === "idle" || voiceState === "error") {
      // Phải gọi đồng bộ trong user gesture (AudioContext / quyền mic).
      void s.start();
      return;
    }
    if (voiceState === "listening" && s.mode === "live") s.stop();
  }, [voiceState]);

  const ask = useCallback(
    (text: string) => {
      const t = text.trim();
      const s = sessionRef.current;
      if (!t || !s) return;
      setError(null);
      // Phiên live chưa mở → mở luôn (đang trong cú chạm); text được giữ lại tới khi kết nối xong.
      if (s.mode === "live" && (voiceState === "idle" || voiceState === "error")) void s.start();
      s.sendText(t);
    },
    [voiceState],
  );

  const onStageAction = useCallback((ev: unknown) => {
    if (!isQuizAnswerEvent(ev)) return;
    sessionRef.current?.sendText(ev.humanFriendlyMessage);
    if (ev.params.correct) {
      setHappy(true);
      if (happyTimer.current) clearTimeout(happyTimer.current);
      happyTimer.current = setTimeout(() => setHappy(false), HAPPY_MS);
    }
  }, []);

  const typingFallback = useCallback(() => {
    setError(null);
    setVoiceState("idle");
    setForceMock(true);
  }, []);

  const dismissError = useCallback(() => setError(null), []);

  const annieState = useMemo(() => mapAnnieState(voiceState, happy), [voiceState, happy]);

  return {
    ready,
    mode,
    voiceState,
    annieState,
    plan,
    focusStep,
    illustration,
    caption,
    childText,
    error,
    cue,
    pressMic,
    interrupt,
    ask,
    onStageAction,
    typingFallback,
    dismissError,
  };
}
