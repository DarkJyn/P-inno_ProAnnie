"use client";
/**
 * useTalk(): nối VoiceSession (Gemini Live hoặc mock) ↔ sân khấu hình ↔ Annie.
 *
 * - Tạo phiên lúc mount (tải sẵn token + SDK) — CHỈ khi phụ huynh đã đồng ý (consentGiven); chưa đồng ý
 *   thì không mint token (TalkScreen sẽ chuyển về trang đồng ý). `start()` chỉ gọi trong handler cú chạm.
 * - Nút mic: idle/error → start; speaking/thinking → interrupt (huỷ câu trả lời); connecting → stop (về idle);
 *   listening (live) → stop.
 * - showVisual → plan mới, dịch ngay trên máy thành kịch bản sân khấu (compileStage, không gọi AI lần hai).
 * - Câu đố mở khi Annie nói xong; answerQuiz chỉ gửi một kết quả cho mỗi lượt chọn.
 * - VoiceState → AnnieState: connecting→thinking, error→idle; "happy" ~2 s sau khi bé chọn đúng.
 * - Annie đang nói → tắt "chạm để nghe" (không chồng tiếng).
 * - waitingForChild → gợi ý nhẹ "Annie đang chờ bé nói tiếp…"; safetyRedirect → tín hiệu trung tính
 *   (Annie mời hỏi chuyện khác, không báo lỗi).
 * - Mic bị từ chối → `typingFallback()` chuyển sang chế độ gõ chữ (phiên mock).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { quizResultMessage, type VisualPlan } from "@proannie/contracts";
import { setSpeaker, setTapToHearSuppressed, type AnnieState } from "@proannie/edukit";
import { compileStage, type StageChoice, type StageScript } from "@proannie/edukit/stage";
import {
  HandsFreeController,
  VOICE_MODE,
  annieBrowserSpeaker,
  createChime,
  createVoiceSession,
  createWakeListener,
  wakewordSupported,
  type HandsFreeState,
  tapToHearMessage,
  type VoiceErrorCode,
  type VoiceSession,
  type VoiceState,
} from "@/voice";
import { consentGiven } from "./consent";

export const HAPPY_MS = 2000;

export interface TalkError {
  code: VoiceErrorCode;
  message: string;
}

/** Gợi ý nhẹ (không phải lỗi) hiện cạnh Annie. */
export type TalkCue = "waiting" | "redirect" | null;

export interface UseTalkOptions {
  forceMock?: boolean;
  /** [DEMO rảnh tay] Ghi đè NEXT_PUBLIC_VOICE_MODE (test). */
  handsFree?: boolean;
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
  /** Kịch bản dựng từ `plan`; null = Annie kể bằng cử chỉ. */
  script: StageScript | null;
  /** Đổi mỗi khi có kế hoạch mới (mã cảnh trên bàn). */
  planId: number;
  /** Annie đã nói xong → bé được chọn đáp án. */
  quizOpen: boolean;
  /** Lời Annie gần nhất (ngắn gọn) cho phụ đề. */
  caption: string;
  childText: string;
  error: TalkError | null;
  cue: TalkCue;
  /** [DEMO rảnh tay] Đang ở chế độ rảnh tay (live + trình duyệt hỗ trợ wakeword). */
  handsFree: boolean;
  /** off = chưa bật (chạm mic để bật) · asleep = chờ "Annie ơi" · awake = đang trò chuyện. */
  hfState: HandsFreeState;
  /** Bấm nút mic: bắt đầu / ngắt lời / tạm dừng. Gọi trực tiếp trong onClick. */
  pressMic(): void;
  /** Nhường loa cho bài làm-cùng-bé: đóng phiên (tắt mic), tắt rảnh tay, cất hình và phụ đề. */
  suspend(): void;
  /** Chạm Annie: ngắt lời nếu Annie đang nói. */
  interrupt(): void;
  ask(text: string): void;
  /** Bé chạm một đáp án. false = bỏ qua (chạm đúp, đã đúng rồi, Annie chưa phản hồi lượt trước). */
  answerQuiz(choice: StageChoice): boolean;
  typingFallback(): void;
  dismissError(): void;
}

export function mapAnnieState(v: VoiceState, happy: boolean, childTurn = false, hfAwake = false): AnnieState {
  if (happy) return "happy";
  // Rảnh tay: mic mở suốt khi Annie thức → lúc chờ cũng là "đang nghe".
  if (hfAwake && v === "listening") return "listening";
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
export function shortCaption(text: string, max = 60): string {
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
  const hfRef = useRef<HandsFreeController | null>(null);
  const [hfState, setHfState] = useState<HandsFreeState>("off");
  const [hfUnavailable, setHfUnavailable] = useState(false);
  const wantHandsFree = opts.handsFree ?? VOICE_MODE === "handsfree";
  const [planId, setPlanId] = useState(0);
  const [quizOpen, setQuizOpen] = useState(false);
  /** Annie đã cất lời kể từ khi có hình mới. */
  const spoke = useRef(false);
  const quiz = useRef({ locked: false, reacted: false, solved: false, tried: new Set<string>() });
  const script = useMemo(() => (plan ? compileStage(plan) : null), [plan]);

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
          if (st === "speaking" || st === "thinking") {
            setCue(null);
            quiz.current.reacted = true;
            if (st === "speaking") spoke.current = true;
          } else if (st !== "connecting") {
            if (spoke.current) setQuizOpen(true);
            if (quiz.current.reacted) quiz.current.locked = false;
          }
        }),
        s.on("waitingForChild", () => setCue("waiting")),
        s.on("childTurn", (on) => setChildTurn(on)),
        s.on("safetyRedirect", () => setCue("redirect")),
        s.on("showVisual", (p) => {
          setFocusStep(null);
          setPlan(p);
          setPlanId((n) => n + 1);
          setQuizOpen(false);
          spoke.current = voiceStateRef.current === "speaking";
          quiz.current = { locked: false, reacted: false, solved: false, tried: new Set() };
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
        s.on("error", (e) => {
          setError({ code: e.code, message: e.message });
          // Mic bị chặn: món trên bàn vẫn hỏi được, cùng giọng Annie, không xin mic nữa.
          if (e.code === "mic_denied" && s.mode === "live") setTextOnly(true);
        }),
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
      if (s.mode === "live" && wantHandsFree && wakewordSupported()) {
        hfRef.current = new HandsFreeController({
          session: s,
          createListener: createWakeListener,
          createChime,
          onState: setHfState,
          onUnavailable: () => setHfUnavailable(true),
        });
      }
      setReady(true);
    });
    return () => {
      alive = false;
      hfRef.current?.disable();
      hfRef.current = null;
      setHfState("off");
      for (const off of offs) off();
      sessionRef.current?.stop();
      sessionRef.current = null;
      setTapToHearSuppressed(false);
      setSpeaker(null);
    };
    // factory cố định theo vòng đời trang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceMock]);

  useEffect(
    () => () => {
      if (happyTimer.current) clearTimeout(happyTimer.current);
    },
    [],
  );

  const interrupt = useCallback(() => {
    sessionRef.current?.interrupt();
  }, []);

  const suspend = useCallback(() => {
    hfRef.current?.disable();
    sessionRef.current?.stop();
    voiceStateRef.current = "idle";
    setVoiceState("idle");
    setChildTurn(false);
    setHappy(false);
    setPlan(null);
    setFocusStep(null);
    setQuizOpen(false);
    setCaption("");
    setChildText("");
    setCue(null);
    setError(null);
  }, []);

  const pressMic = useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    setError(null);
    const hf = hfRef.current;
    if (hf && !hfUnavailable) {
      // Rảnh tay: chạm lần đầu = bật (cần cú chạm cho mic/âm thanh); đang ngủ = đánh thức.
      if (hf.state === "off") {
        if (hf.enable()) return;
      } else if (hf.state === "asleep") {
        hf.wake();
        return;
      }
      // awake: nút mic vẫn hoạt động như cũ (dự phòng).
    }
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
  }, [voiceState, childTurn, hfUnavailable]);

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

  const answerQuiz = useCallback((choice: StageChoice): boolean => {
    const q = quiz.current;
    const s = sessionRef.current;
    if (!s || q.solved || q.locked || q.tried.has(choice.label)) return false;
    q.tried.add(choice.label);
    q.locked = true;
    q.solved = choice.correct;
    // Annie đang nói sẵn thì hết câu đó là mở khoá.
    q.reacted = voiceStateRef.current === "speaking";
    hfRef.current?.setQuizPending(false);
    // Bé chạm đáp án khi Annie đang ngủ → đánh thức để Annie khen/gợi ý.
    if (hfRef.current?.state === "asleep") hfRef.current.wake();
    s.sendText(quizResultMessage(choice.label, choice.correct));
    if (choice.correct) {
      setHappy(true);
      if (happyTimer.current) clearTimeout(happyTimer.current);
      happyTimer.current = setTimeout(() => setHappy(false), HAPPY_MS);
    }
    return true;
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

  // Hình mới có câu đố → Annie chờ lâu hơn trước khi ngủ.
  useEffect(() => {
    hfRef.current?.setQuizPending(!!plan?.quiz);
  }, [plan]);

  // Không dùng được wakeword (bị chặn quyền…) → tắt rảnh tay, quay về bấm mic.
  useEffect(() => {
    if (hfUnavailable) hfRef.current?.disable();
  }, [hfUnavailable]);

  const handsFree = ready && !!hfRef.current && !hfUnavailable;
  const annieState = useMemo(
    () => mapAnnieState(voiceState, happy, childTurn, handsFree && hfState === "awake"),
    [voiceState, happy, childTurn, handsFree, hfState],
  );

  return {
    ready,
    mode,
    textOnly,
    childTurn,
    voiceState,
    annieState,
    plan,
    focusStep,
    script,
    planId,
    quizOpen,
    caption,
    childText,
    error,
    cue,
    handsFree,
    hfState,
    pressMic,
    suspend,
    interrupt,
    ask,
    answerQuiz,
    typingFallback,
    dismissError,
  };
}
