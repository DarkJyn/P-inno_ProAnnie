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
import { isQuizAnswerEvent, setSpeaker, setTapToHearSuppressed, type AnnieState } from "@proannie/edukit";
import {
  annieBrowserSpeaker,
  createVoiceSession,
  tapToHearMessage,
  type VoiceErrorCode,
  type VoiceSession,
  type VoiceState,
} from "@/voice";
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
  /** Gõ chữ ở chế độ live (mic lỗi): vẫn là giọng Annie qua Gemini, không chuyển sang mock. */
  textOnly: boolean;
  /** Bé đã bấm mic và đang nói (lượt của bé); bấm lần nữa để gửi. */
  childTurn: boolean;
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

export function mapAnnieState(v: VoiceState, happy: boolean, childTurn = false): AnnieState {
  if (happy) return "happy";
  // Theo lượt: Annie chỉ "nghe" khi bé đã bấm mic; còn lại là chờ bé bấm.
  if (childTurn) return "listening";
  switch (v) {
    case "listening":
      return "idle";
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
  const voiceStateRef = useRef<VoiceState>("idle");
  const [textOnly, setTextOnly] = useState(false);
  const [childTurn, setChildTurn] = useState(false);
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
          voiceStateRef.current = st;
          setVoiceState(st);
          if (st === "idle" || st === "error") setChildTurn(false);
          if (st === "speaking" || st === "thinking") setCue(null);
        }),
        s.on("waitingForChild", () => setCue("waiting")),
        s.on("childTurn", (on) => setChildTurn(on)),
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
      // MỘT giọng: chạm-để-nghe dùng chính giọng Annie của phiên hiện tại.
      if (s.mode === "live") {
        setSpeaker((text, kind) => {
          // Đếm: chỉ phản hồi bằng hình (mỗi lần chạm thành một lượt Gemini sẽ chồng giọng).
          if (kind !== "label") return;
          const st = voiceStateRef.current;
          if (st === "listening" || st === "idle") s.sendText(tapToHearMessage(text));
        });
      } else {
        const spk = annieBrowserSpeaker();
        setSpeaker(spk ? (text) => spk.speak(text) : null);
      }
      setReady(true);
    });
    return () => {
      alive = false;
      for (const off of offs) off();
      sessionRef.current?.stop();
      sessionRef.current = null;
      setTapToHearSuppressed(false);
      setSpeaker(null);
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
    if (s.mode === "mock") {
      // Mock = gõ chữ: mic chỉ "bật" phiên; câu hỏi đi qua ô gõ.
      if (voiceState === "speaking" || voiceState === "thinking") s.interrupt();
      else if (voiceState === "idle" || voiceState === "error") void s.start();
      return;
    }
    // Live, THEO LƯỢT: bấm = bắt đầu nói, bấm lần nữa = gửi.
    if (childTurn) {
      s.endChildTurn();
      return;
    }
    if (voiceState === "connecting") {
      // Bé đổi ý khi đang kết nối → huỷ, về idle ngay (không chờ sự kiện state).
      s.stop();
      setVoiceState("idle");
      return;
    }
    if (voiceState === "idle" || voiceState === "error") {
      // Phải gọi đồng bộ trong user gesture (AudioContext / quyền mic); lời bé được giữ tới khi kết nối xong.
      void s.start();
    }
    // Annie đang nói / nghĩ → beginChildTurn tự dừng Annie rồi mở lượt của bé.
    s.beginChildTurn();
  }, [voiceState, childTurn]);

  const ask = useCallback(
    (text: string) => {
      const t = text.trim();
      const s = sessionRef.current;
      if (!t || !s) return;
      setError(null);
      // Phiên live chưa mở → mở luôn (đang trong cú chạm); text được giữ lại tới khi kết nối xong.
      if (s.mode === "live" && (voiceState === "idle" || voiceState === "error")) void s.start(textOnly ? { mic: false } : undefined);
      s.sendText(t);
    },
    [voiceState, textOnly],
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
    voiceStateRef.current = "idle";
    // Có Gemini (live) → gõ chữ vẫn qua phiên live, cùng giọng Annie. Chỉ dùng mock khi không có live.
    if (sessionRef.current?.mode === "live") setTextOnly(true);
    else setForceMock(true);
  }, []);

  const dismissError = useCallback(() => setError(null), []);

  const annieState = useMemo(() => mapAnnieState(voiceState, happy, childTurn), [voiceState, happy, childTurn]);

  return {
    ready,
    mode,
    textOnly,
    childTurn,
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
