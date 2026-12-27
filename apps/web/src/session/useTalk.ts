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
 * - Chọn sai: đóng đáp án, diễn lại, rồi Annie đọc lại câu đố và đáp án mới mở (`reviewing`: chưa phải lượt bé).
 * - Chạm món khi phiên chưa sẵn: nhớ món cuối, sẵn thì hỏi.
 * - VoiceState → AnnieState: connecting→thinking, error→idle; "happy" ~2 s sau khi bé chọn đúng.
 * - Annie đang nói → tắt "chạm để nghe" (không chồng tiếng).
 * - waitingForChild → gợi ý nhẹ "Annie đang chờ bé nói tiếp…"; safetyRedirect → tín hiệu trung tính
 *   (Annie mời hỏi chuyện khác, không báo lỗi).
 * - Mic bị từ chối → `typingFallback()` chuyển sang chế độ gõ chữ (phiên mock).
 * - `noMic` (ba mẹ chọn "Không dùng mic"): vẫn là phiên live nhưng không bao giờ xin mic.
 * - Mock không có mic: cốc diễn đúng một lượt (chạm = bé nói, chạm lần nữa = gửi câu mẫu) để không chạm nào vào khoảng không.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { quizResultMessage, type VisualPlan } from "@proannie/contracts";
import { setSpeaker, setTapToHearSuppressed, type AnnieState } from "@proannie/edukit";
import { compileStage, type StageChoice, type StageScript } from "@proannie/edukit/stage";
import {
  HandsFreeController,
  MOCK_SAMPLE_QUESTIONS,
  VOICE_MODE,
  annieBrowserSpeaker,
  createChime,
  createVoiceSession,
  createWakeListener,
  wakewordSupported,
  type HandsFreeState,
  tapToHearMessage,
  quizRepeatMessage,
  type VoiceErrorCode,
  type VoiceSession,
  type VoiceState,
} from "@/voice";
import { heardChoice, praisesAnswer } from "@/voice/heard";
import { replayBeats } from "@/world/deskShot";
import { consentGiven } from "./consent";

export const HAPPY_MS = 2000;
/** Chạm đúp cùng một món trong khoảng này chỉ tính một câu hỏi. */
export const SAME_ASK_MS = 1500;
/** Phiên live đang nghĩ: trong khoảng này không nhận thêm câu hỏi (kẻo bé nhận hai câu trả lời). Quá thì coi như kẹt. */
export const ASK_PENDING_MS = 8000;
/** Đáp án đã gửi mà Annie không phản hồi: sau ngần này bé chọn lại được. */
export const QUIZ_LOCK_MS = 8000;
/** Chọn sai trong cảnh: chờ vật lắc xong, diễn lại nhịp dẫn tới đáp án rồi nhịp đáp án, cuối cùng về nhịp cuối. */
export const REPLAY_MS = [900, 3000, 5800] as const;
/** Sau nhịp diễn lại cuối, chờ hình yên rồi mới hỏi lại. */
export const REPLAY_SETTLE_MS = 1500;
/** Đáp án là khối trước mặt (không có nhịp diễn lại): chờ sân khấu đếm lại xong. */
export const RECOUNT_MS = 3000;

export interface TalkError {
  code: VoiceErrorCode;
  message: string;
}

/** Gợi ý nhẹ (không phải lỗi) hiện cạnh Annie. */
export type TalkCue = "waiting" | "redirect" | null;

export interface UseTalkOptions {
  forceMock?: boolean;
  /** Ba mẹ chọn không dùng mic: hỏi bằng món trên bàn, không bao giờ xin quyền mic. */
  noMic?: boolean;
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
  /** Bé vừa trả lời câu đố bằng LỜI: hình phản ứng như khi chạm (Annie tự khen, không gửi thêm gì). */
  spokenAnswer: { id: number; index: number; correct: boolean } | null;
  /** Lời Annie gần nhất (ngắn gọn) cho phụ đề. */
  caption: string;
  childText: string;
  error: TalkError | null;
  cue: TalkCue;
  /** [DEMO rảnh tay] Đang ở chế độ rảnh tay (live + trình duyệt hỗ trợ wakeword). */
  handsFree: boolean;
  /** off = chưa bật (chạm mic để bật) · asleep = chờ "Annie ơi" · awake = đang trò chuyện. */
  hfState: HandsFreeState;
  /** Đang diễn lại sau khi bé chọn sai: chưa tới lượt bé. */
  reviewing: boolean;
  /** Bé rời cảnh (về nhà, ba mẹ mở tờ thông tin): huỷ mọi thứ đang nghe, đang chờ gửi, đang nói hay đang kết nối. */
  leave(): void;
  /** Không mic, đứt mạng: nối lại phiên chỉ có chữ. Gọi trực tiếp trong onClick. */
  reconnect(): void;
  /** Bấm nút mic: bắt đầu / ngắt lời / tạm dừng. Gọi trực tiếp trong onClick. */
  pressMic(): void;
  /** Nhường loa cho bài làm-cùng-bé: đóng phiên (tắt mic), tắt rảnh tay, cất hình và phụ đề. */
  suspend(): void;
  /** Chạm Annie: ngắt lời nếu Annie đang nói. */
  interrupt(): void;
  ask(text: string): void;
  /** Bé chạm một đáp án. false = bỏ qua (chạm đúp, đã đúng rồi, Annie chưa phản hồi lượt trước). Chạm lại đáp án sai vẫn được gợi ý lại. */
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

/** Phụ đề chạy theo giọng: câu dài thì sang dòng mới như phụ đề phim, luôn thấy chữ đang được đọc. */
export function rollingCaption(text: string, max = 60): string {
  const t = text.replace(/\s+/g, " ").trim();
  // câu cuối, kể cả đang đọc dở
  const sentence = t.match(/[^.!?…]+[.!?…]*\s*$/)?.[0].trim() ?? t;
  let line = "";
  for (const w of sentence.split(" ")) line = line && line.length + 1 + w.length > max ? w : line ? `${line} ${w}` : w;
  return line;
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
  const [textOnly, setTextOnly] = useState(!!opts.noMic);
  const lastAsk = useRef({ text: "", at: 0 });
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
  const [quizOpen, setQuizOpenState] = useState(false);
  const quizOpenRef = useRef(false);
  const setQuizOpen = useCallback((on: boolean) => {
    quizOpenRef.current = on;
    setQuizOpenState(on);
  }, []);
  const [spokenAnswer, setSpokenAnswer] = useState<Talk["spokenAnswer"]>(null);
  /** Bé đang trả lời bằng lời khi câu đố mở: "open" = chưa rõ chọn gì, còn nghe lời Annie. */
  const spokenTurn = useRef<"open" | null>(null);
  /** Annie đã cất lời kể từ khi có hình mới. */
  const spoke = useRef(false);
  const quiz = useRef({ locked: false, lockedAt: 0, reacted: false, solved: false });
  const script = useMemo(() => (plan ? compileStage(plan) : null), [plan]);
  const scriptRef = useRef(script);
  scriptRef.current = script;
  const replay = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** Đang diễn lại: `shown` = hình đã diễn xong, còn chờ Annie nói xong để đọc lại câu đố. */
  const [review, setReviewState] = useState<{ question: string; shown: boolean } | null>(null);
  const reviewRef = useRef(review);
  const setReview = useCallback((next: { question: string; shown: boolean } | null) => {
    reviewRef.current = next;
    setReviewState(next);
  }, []);
  /** Đã nhờ Annie đọc lại câu đố, đáp án còn đóng. Kiểu gì cũng phải mở lại: mạng đứt, Annie im, hay trả lời không tiếng. */
  const rereading = useRef(false);
  const stopReplay = useCallback(() => {
    rereading.current = false;
    for (const t of replay.current) clearTimeout(t);
    replay.current = [];
    setReview(null);
  }, [setReview]);
  /** Món bé chạm khi phiên chưa sẵn. */
  const pending = useRef<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const askRef = useRef<(text: string) => void>(() => undefined);
  const thinkingAt = useRef(0);
  /** Bé đúng rồi: Annie vui, hình về nhịp cuối. */
  const celebrate = useCallback(() => {
    setHappy(true);
    if (happyTimer.current) clearTimeout(happyTimer.current);
    happyTimer.current = setTimeout(() => setHappy(false), HAPPY_MS);
    const last = scriptRef.current?.beats.length;
    if (last) setFocusStep((n) => (n === null ? n : last));
  }, []);
  const answerBySpeech = useCallback(
    (index: number) => {
      const choice = scriptRef.current?.quiz?.choices[index];
      if (!choice || quiz.current.solved) return;
      spokenTurn.current = null;
      hfRef.current?.setQuizPending(!choice.correct);
      setSpokenAnswer((a) => ({ id: (a?.id ?? 0) + 1, index, correct: choice.correct }));
      if (!choice.correct) return;
      quiz.current.solved = true;
      celebrate();
    },
    [celebrate],
  );
  useEffect(() => stopReplay, [stopReplay]);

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
          if (st === "thinking" && voiceStateRef.current !== "thinking") thinkingAt.current = Date.now();
          voiceStateRef.current = st;
          setVoiceState(st);
 
          if (st === "idle" || st === "error") {
            setChildTurn(false);
            // Đứt phiên giữa câu đố: mở khoá để bé chạm lại, khỏi chờ diễn lại.
            quiz.current.locked = false;
            if (reviewRef.current || rereading.current) {
              stopReplay();
              setQuizOpen(true);
            }
          }
          if (st === "speaking" || st === "thinking") {
            setCue(null);
            quiz.current.reacted = true;
            if (st === "speaking") spoke.current = true;
          } else if (st !== "connecting") {
            if ((spoke.current || (rereading.current && quiz.current.reacted)) && !reviewRef.current) {
              rereading.current = false;
              setQuizOpen(true);
            }
            if (quiz.current.reacted) quiz.current.locked = false;
          }
        }),
        s.on("waitingForChild", () => setCue("waiting")),
        s.on("childTurn", (on) => {
          setChildTurn(on);
          if (on) spokenTurn.current = quizOpenRef.current && !quiz.current.solved && !reviewRef.current ? "open" : null;
        }),
        s.on("safetyRedirect", () => setCue("redirect")),
        s.on("showVisual", (p) => {
          stopReplay();
          setFocusStep(null);
          setPlan(p);
          setPlanId((n) => n + 1);
          setQuizOpen(false);
          spoke.current = voiceStateRef.current === "speaking";
          quiz.current = { locked: false, lockedAt: 0, reacted: false, solved: false };
        }),
        s.on("focusStep", (n) => setFocusStep(n)),
        s.on("shortAnswer", () => {
          stopReplay();
          setPlan(null);
          setFocusStep(null);
          setQuizOpen(false);
        }),
        // Server huỷ đúng lời gọi vẽ đang hiện (bé ngắt lời trước khi Annie kịp kể): cất hình đó đi.
        s.on("visualCancelled", () => {
          stopReplay();
          setPlan(null);
          setFocusStep(null);
          setQuizOpen(false);
        }),
        s.on("transcript", (t) => {
          if (t.role === "child") setCue((c) => (c === "waiting" ? null : c));
          if (spokenTurn.current && scriptRef.current?.quiz) {
            const { choices, question } = scriptRef.current.quiz;
            if (t.role === "child") {
              const at = t.final ? heardChoice(t.text, choices, question) : -1;
              if (at >= 0) answerBySpeech(at);
            } else if (praisesAnswer(t.text)) answerBySpeech(choices.findIndex((c) => c.correct));
          }
          if (t.role === "annie") setCaption(s.mode === "live" ? rollingCaption(t.text) : shortCaption(t.text));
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
      if (s.mode === "live" && wantHandsFree && !opts.noMic && wakewordSupported()) {
        hfRef.current = new HandsFreeController({
          session: s,
          createListener: createWakeListener,
          createChime,
          onState: setHfState,
          onUnavailable: () => setHfUnavailable(true),
        });
      }
      setReady(true);
      const queued = pending.current;
      pending.current = null;
      setWaiting(false);
      if (queued) askRef.current(queued);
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
    lastAsk.current.at = 0; // đã huỷ câu trả lời thì hỏi lại được ngay
    sessionRef.current?.interrupt();
  }, []);

  const cancelTurn = useCallback(() => {
    sessionRef.current?.cancelChildTurn();
    setChildTurn(false);
  }, []);

  /** Gửi chữ cho Annie; phiên đang đóng hay lỗi thì mở lại (đang trong cú chạm), chữ chờ tới khi nối xong. */
  const send = useCallback(
    (s: VoiceSession, text: string) => {
      cancelTurn();
      const state = voiceStateRef.current;
      if (s.mode === "live" && (state === "idle" || state === "error")) void s.start(textOnly ? { mic: false } : { waitMic: false });
      s.sendText(text);
    },
    [cancelTurn, textOnly],
  );

  const suspend = useCallback(() => {
    stopReplay();
    pending.current = null;
    setWaiting(false);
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
  }, [stopReplay]);

  /** Thôi diễn lại: đáp án mở lại, hình về nhịp cuối. */
  const endReview = useCallback(() => {
    if (!reviewRef.current) return;
    stopReplay();
    setQuizOpen(true);
    const last = scriptRef.current?.beats.length;
    if (last) setFocusStep((n) => (n === null ? n : last));
  }, [stopReplay]);

  const leave = useCallback(() => {
    pending.current = null;
    setWaiting(false);
    lastAsk.current.at = 0;
    endReview();
    cancelTurn();
    const s = sessionRef.current;
    if (!s) return;
    if (voiceStateRef.current === "connecting") {
      // Đóng hẳn: kết nối xong sau lưng tờ thông tin thì Annie sẽ tự nói.
      s.stop();
      voiceStateRef.current = "idle";
      setVoiceState("idle");
    } else s.interrupt();
  }, [endReview, cancelTurn]);

  const reconnect = useCallback(() => {
    setError(null);
    void sessionRef.current?.start({ mic: false });
  }, []);

  const pressMic = useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    setError(null);
    endReview();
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
      // Mock không thu tiếng: diễn một lượt nói, gửi câu mẫu đầu tiên.
      if (voiceState === "speaking" || voiceState === "thinking") s.interrupt();
      else if (childTurn) {
        setChildTurn(false);
        s.sendText(MOCK_SAMPLE_QUESTIONS[0]!);
      } else {
        if (voiceState === "idle" || voiceState === "error") void s.start();
        setChildTurn(true);
      }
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
  }, [voiceState, childTurn, hfUnavailable, endReview]);

  const ask = useCallback(
    (text: string) => {
      const t = text.trim();
      const s = sessionRef.current;
      if (!t) return;
      if (!s) {
        pending.current = t;
        setWaiting(true);
        return;
      }
      const now = Date.now();
      if (t === lastAsk.current.text && now - lastAsk.current.at < SAME_ASK_MS) return;
      // Annie còn đang nghĩ (câu chạm hay câu bé nói): chỉ nhận một câu hỏi.
      if (s.mode === "live" && voiceStateRef.current === "thinking" && now - Math.max(thinkingAt.current, lastAsk.current.at) < ASK_PENDING_MS) return;
      lastAsk.current = { text: t, at: now };
      endReview();
      setError(null);
      setCaption(""); // phụ đề câu trước không được hiện lại cạnh hình mới
      send(s, t);
    },
    [send, endReview],
  );
  askRef.current = ask;

  const answerQuiz = useCallback(
    (choice: StageChoice): boolean => {
      const q = quiz.current;
      const s = sessionRef.current;
      const now = Date.now();
      if (!s || reviewRef.current || q.solved || (q.locked && now - q.lockedAt < QUIZ_LOCK_MS)) return false;
      q.locked = true;
      q.lockedAt = now;
      q.solved = choice.correct;
      // Annie đang nói sẵn thì hết câu đó là mở khoá.
      q.reacted = voiceStateRef.current === "speaking";
      hfRef.current?.setQuizPending(false);
      // Bé chạm đáp án khi Annie đang ngủ → đánh thức để Annie khen/gợi ý.
      if (hfRef.current?.state === "asleep") hfRef.current.wake();
      setError(null);
      send(s, quizResultMessage(choice.label, choice.correct));
      stopReplay();
      if (choice.correct) {
        celebrate();
        return true;
      }
      // Sai: "mình cùng xem lại" thì phải thấy lại thật.
      const steps = replayBeats(scriptRef.current);
      replay.current = steps.map((beat, i) => setTimeout(() => setFocusStep(beat), REPLAY_MS[i + (REPLAY_MS.length - steps.length)]));
      const question = scriptRef.current?.quiz?.question;
      if (question) {
        // Đang xem lại thì chưa tới lượt bé. Đóng đáp án sau khi vật đã lắc xong.
        setReview({ question, shown: false });
        replay.current.push(
          setTimeout(() => setQuizOpen(false), REPLAY_MS[0]),
          setTimeout(() => setReview({ question, shown: true }), steps.length ? REPLAY_MS[2] + REPLAY_SETTLE_MS : RECOUNT_MS),
        );
      }
      return true;
    },
    [send, stopReplay, setReview, celebrate],
  );

  // Xem lại xong và Annie đã nói xong → đọc lại câu đố; đáp án mở khi Annie nói hết câu đó.
  useEffect(() => {
    if (!review?.shown) return;
    const s = sessionRef.current;
    if (voiceState === "listening" && s) {
      setReview(null);
      spoke.current = false;
      quiz.current.locked = false;
      quiz.current.reacted = false;
      rereading.current = true;
      send(s, quizRepeatMessage(review.question));
      replay.current.push(
        setTimeout(() => {
          if (!rereading.current || voiceStateRef.current === "speaking") return;
          rereading.current = false;
          setQuizOpen(true);
        }, QUIZ_LOCK_MS),
      );
    } else {
      // Annie mãi không nói xong (mạng treo): đừng giữ đáp án đóng.
      const timer = setTimeout(endReview, QUIZ_LOCK_MS);
      return () => clearTimeout(timer);
    }
  }, [review, voiceState, send, setReview, endReview]);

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
    () => (waiting ? "thinking" : mapAnnieState(voiceState, happy, childTurn, handsFree && hfState === "awake")),
    [waiting, voiceState, happy, childTurn, handsFree, hfState],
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
    spokenAnswer,
    caption,
    childText,
    error,
    cue,
    handsFree,
    hfState,
    leave,
    reconnect,
    reviewing: review !== null,
    pressMic,
    suspend,
    interrupt,
    ask,
    answerQuiz,
    typingFallback,
    dismissError,
  };
}
