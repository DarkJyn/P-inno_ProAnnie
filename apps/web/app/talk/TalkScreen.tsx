"use client";
/**
 * Màn hình trò chuyện (design-system §12, v4 "thế giới Annie"): Annie 3D làm chủ sân khấu lúc chờ (data-scene="hero"),
 * nép sang trái khi có hình và tấm bảng trượt vào (data-scene="lesson"). Không có WebGL → Annie SVG như cũ.
 * Bé mầm non chưa biết chữ nên KHÔNG có ô gõ: bé hỏi bằng giọng hoặc chạm thẻ hình. Mic lỗi → vẫn dùng thẻ hình.
 * Bài làm cùng Annie (src/lessons) chạy ngay tại đây bằng tiếng và chạm: bảng hình hoặc ngôi sao = xong, bàn tay = giúp.
 * Bài vận động: Annie ở giữa làm mẫu (data-scene="play"); bài gấp giấy: hình trên bảng ("lesson"). Trong bài bé nói được "xong rồi", "khó quá", "làm lại" (LISTEN).
 * Nút nhà đưa bé từ bảng hình về màn chào. `?q=…` tự hỏi khi mở trang (QA, chỉ chế độ thử nghiệm). Lỗi: thẻ thân thiện (mic bị chặn → gõ chữ).
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Lesson } from "@proannie/contracts";
import { AnnieAvatar, EduThemeProvider, PictureGlyph, type AnnieState } from "@proannie/edukit";
import { MOCK_SAMPLE_QUESTIONS, type VoiceSession } from "@/voice";
import { useTalk, type Talk, type TalkError } from "@/session/useTalk";
import { clearConsent, consentGiven } from "@/session/consent";
import { VisualStage } from "@/stage/VisualStage";
import { AnnieWorld } from "@/world/AnnieWorld";
import { isDraft, lessonsFor } from "@/lessons";
import { LessonBoard } from "@/lessons/LessonBoard";
import { createLessonEar, type LessonEar } from "@/lessons/ear";
import { useLesson, type LessonRun } from "@/lessons/useLesson";
import { canAnswer, canHear, type PlayerState } from "@/lessons/player";
import { lessonVoiceAvailable, type LessonVoice } from "@/lessons/voice";
import { Icon, type IconName } from "@/stage/icons";
import { VoiceDebugPanel } from "./VoiceDebugPanel";

const CAPTIONS_KEY = "proannie.captions";

/** Thẻ gợi ý: biểu tượng đi trước chữ (chữ cho phụ huynh đọc kèm). */
const SUGGESTIONS: { q: string; pic: string }[] = [
  { q: MOCK_SAMPLE_QUESTIONS[0], pic: "rain" },
  { q: MOCK_SAMPLE_QUESTIONS[1], pic: "apple" },
  { q: MOCK_SAMPLE_QUESTIONS[3], pic: "frog" },
  { q: MOCK_SAMPLE_QUESTIONS[4], pic: "sprout" },
];

const LESSONS = lessonsFor(process.env.NODE_ENV === "production");

/** [DEMO Gemini] Nghe lệnh của bé trong bài. Bật sẵn khi chạy dev; production phải tự bật bằng build arg. */
const LISTEN = process.env.NEXT_PUBLIC_LESSON_LISTEN ? process.env.NEXT_PUBLIC_LESSON_LISTEN === "1" : process.env.NODE_ENV === "development";

const STATUS: Record<AnnieState | "connecting" | "error", string> = {
  idle: "Bấm mic để nói",
  connecting: "Đang kết nối…",
  listening: "Annie đang nghe bé…",
  thinking: "Đang nghĩ…",
  speaking: "Đang nói…",
  happy: "Giỏi quá!",
  error: "Chưa nghe được",
};

function statusText(t: Talk): string {
  if (!t.ready) return "Đang chuẩn bị…";
  if (t.annieState === "happy") return STATUS.happy;
  if (t.handsFree) {
    if (t.hfState === "off") return "Chạm mic để bật Annie";
    if (t.hfState === "asleep") return "Gọi “Annie ơi” để nói chuyện";
    if (t.voiceState === "listening") return STATUS.listening;
  }
  if (t.childTurn) return STATUS.listening;
  if (t.mode === "live" && t.voiceState === "listening") return STATUS.idle;
  if (t.mode === "mock" && (t.voiceState === "listening" || t.voiceState === "idle")) return "Chờ bé hỏi";
  return STATUS[t.voiceState];
}

type MicVisual = "ready" | "listening" | "speaking" | "busy" | "error";

function micVisual(t: Talk): MicVisual {
  if (!t.ready) return "busy";
  if (t.handsFree && t.hfState !== "awake") return "ready";
  if (t.handsFree && t.voiceState === "listening") return "listening";
  // Theo lượt: "listening" = bé đang nói (vòng sóng), bấm lần nữa để gửi.
  if (t.childTurn) return "listening";
  if (t.error?.code === "mic_denied" || (t.voiceState === "error" && t.mode === "live")) return "error";
  if (t.mode === "live") return t.voiceState === "connecting" ? "busy" : "ready"; // kể cả khi Annie nói/nghĩ: bấm = bé nói luôn
  if (t.voiceState === "connecting" || t.voiceState === "thinking") return "busy";
  if (t.voiceState === "speaking") return "speaking";
  return "ready";
}

const MIC: Record<MicVisual, { icon: IconName | null; label: string }> = {
  ready: { icon: "mic", label: "Bấm để nói với Annie" },
  listening: { icon: "send", label: "Annie đang nghe — bé nói xong Annie tự trả lời, bấm để gửi ngay" },
  speaking: { icon: "hand", label: "Chạm để ngắt lời" },
  busy: { icon: null, label: "Annie đang nghĩ — chạm để dừng" },
  error: { icon: "mic-off", label: "Không dùng được mic" },
};

function errorCopy(e: TalkError): { text: string; icon: IconName } {
  switch (e.code) {
    case "mic_denied":
      return { text: "Micro chưa bật. Bé chọn thẻ hình nhé!", icon: "mic-off" };
    case "network":
    case "token":
      return { text: "Mất kết nối rồi. Thử lại nhé!", icon: "refresh" };
    case "illustrate":
      return { text: "Hình chưa vẽ xong. Hỏi lại nhé!", icon: "gallery" };
    default:
      return { text: "Có trục trặc nhỏ. Thử lại nhé!", icon: "refresh" };
  }
}

function readCaptionsPref(): boolean {
  try {
    return window.localStorage.getItem(CAPTIONS_KEY) !== "off";
  } catch {
    return true;
  }
}

export interface TalkScreenProps {
  forceMock?: boolean;
  /** Test hook. */
  createSession?: (opts: { forceMock?: boolean }) => Promise<VoiceSession>;
  /** Test hook. */
  lessons?: Lesson[];
  /** Test hook. */
  lessonVoice?: LessonVoice;
  /** Test hook. */
  lessonEar?: LessonEar;
  /** Ẩn thẻ bài khi máy không phát được tiếng Việt (mặc định ở production: bé không đọc được chữ). */
  requireVoice?: boolean;
}

export function TalkScreen({ forceMock, createSession, lessons = LESSONS, lessonVoice, lessonEar, requireVoice = process.env.NODE_ENV === "production" }: TalkScreenProps) {
  const t = useTalk({ forceMock, createSession });
  const [captions, setCaptions] = useState(true);
  const [info, setInfo] = useState(false);
  /** Hình (theo seq) mà bé đã bấm nút nhà để cất đi. */
  const [putAway, setPutAway] = useState<number | null>(null);
  const stageRef = useRef<HTMLElement>(null);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [world, setWorld] = useState(false);
  const prevVoice = useRef(t.voiceState);
  const [ear] = useState(() => lessonEar ?? (LISTEN ? createLessonEar() : null));
  // Chế độ thử nghiệm không gọi mạng nên cũng không nghe.
  const ls = useLesson({ world, voice: lessonVoice, ear: t.mode === "live" || lessonEar ? ear : null });
  const doing = ls.state;
  const [voiceOk, setVoiceOk] = useState(!requireVoice);
  useEffect(() => {
    let alive = true;
    if (requireVoice) void lessonVoiceAvailable().then((ok) => alive && setVoiceOk(ok));
    return () => void (alive = false);
  }, [requireVoice]);

  const startLesson = (l: Lesson) => {
    t.suspend();
    ls.start(l);
  };

  // Annie nói xong lượt giải thích → đưa câu đố vào tầm nhìn (phone: câu đố nằm dưới hình).
  useEffect(() => {
    const was = prevVoice.current;
    prevVoice.current = t.voiceState;
    if (was !== "speaking" || t.voiceState !== "listening") return;
    const quiz = stageRef.current?.querySelector<HTMLElement>('[data-ek="quiz"]');
    if (!quiz || typeof quiz.scrollIntoView !== "function") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    quiz.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [t.voiceState]);

  useEffect(() => {
    if (!consentGiven()) window.location.replace("/");
    setCaptions(readCaptionsPref());
  }, []);

  // Bảng hình luôn được dàn trên một "khổ giấy" cố định (1040×700 ngang, rộng 520 dọc) rồi phóng/thu cho vừa bảng thật.
  // Nhờ vậy bố cục giống nhau ở mọi cỡ màn hình và mọi mức zoom của trình duyệt, không còn chỗ chật chỗ thưa.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const wide = window.matchMedia?.("(min-width: 900px) and (orientation: landscape)");
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 2 || h < 2) return;
      const k = wide?.matches ? Math.min(w / 1040, h / 700) : w / 520;
      el.style.setProperty("--pa-fit", String(Math.round(Math.max(0.55, Math.min(2.2, k)) * 1000) / 1000));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    wide?.addEventListener?.("change", fit);
    return () => {
      ro.disconnect();
      wide?.removeEventListener?.("change", fit);
    };
  }, []);

  // QA/chụp màn hình: /talk?mock=1&q=… tự hỏi một câu (chỉ ở chế độ thử nghiệm, không tốn lượt Gemini).
  const autoAsked = useRef(false);
  useEffect(() => {
    if (!t.ready || t.mode !== "mock" || autoAsked.current) return;
    autoAsked.current = true;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) t.ask(q);
  }, [t.ready, t.mode, t]);

  const toggleCaptions = () => {
    setCaptions((c) => {
      try {
        window.localStorage.setItem(CAPTIONS_KEY, c ? "off" : "on");
      } catch {
        /* ignore */
      }
      return !c;
    });
  };

  const mic = micVisual(t);
  const micLabel = t.handsFree && t.hfState === "off"
    ? "Bật Annie (sau đó gọi “Annie ơi”)"
    : t.handsFree && t.hfState === "asleep"
      ? "Đánh thức Annie"
      : MIC[mic].label;
  const speaking = t.voiceState === "speaking";

  const onMic = () => {
    if (mic === "error") {
      t.typingFallback();
      return;
    }
    t.pressMic();
  };

  const annieTap = () => {
    if (doing) return ls.tap("annie");
    if (speaking) t.interrupt();
  };

  // Có hình (hoặc đang vẽ) → Annie nép sang bên, tấm bảng trượt vào.
  const hasPicture = t.illustration.isStreaming || t.illustration.text.trim().length > 0;
  const lesson = hasPicture && (t.illustration.isStreaming || putAway !== t.illustration.seq);
  const shown = lesson ? t.illustration : { ...t.illustration, text: "" };

  const bubble = doing
    ? { text: ls.line, child: false }
    : t.cue === "redirect" && !speaking
      ? { text: "Mình hỏi chuyện khác nhé!", child: false }
      : t.caption
        ? { text: t.caption, child: false }
        : t.childText && (t.voiceState === "thinking" || t.voiceState === "listening")
          ? { text: t.childText, child: true }
          : !lesson && t.ready && !t.error
            ? { text: "Chào bé! Bé muốn hỏi Annie gì nào?", child: false }
            : null;

  const annieLabel = doing ? "Annie" : speaking ? "Annie đang nói. Chạm để ngắt lời" : "Annie";
  const status = statusText(t);
  const statusState = t.annieState === "happy" ? "happy" : t.voiceState;
  const annieState = doing ? lessonAnnie(ls) : t.annieState;
  // Lên bước và có 3D: Annie làm mẫu giữa màn ("play"). Còn lại (đồ cần lấy, gấp giấy, không có 3D): hình trên bảng.
  const onStage = doing && world && doing.lesson.kind !== "hands" && doing.phase !== "intro" && doing.part === "step";
  const scene = doing ? (onStage ? "play" : "lesson") : lesson ? "lesson" : "hero";

  const empty = (
    <div className="pa-empty">
      <p className="pa-empty-title">Bé hỏi Annie nhé!</p>
      <div className="pa-suggests" role="group" aria-label="Làm cùng Annie và câu hỏi gợi ý">
        {(voiceOk ? lessons : []).map((l) => (
          <button
            key={l.id}
            type="button"
            className="pa-suggest pa-suggest--make"
            onClick={() => startLesson(l)}
            aria-label={`Làm cùng Annie: ${l.title}`}
          >
            <span className="pa-suggest-pic" aria-hidden="true">
              <PictureGlyph name={l.picture} size={44} />
            </span>
            <span>{l.title}</span>
            {isDraft(l) ? <span className="pa-draft">Nháp</span> : null}
          </button>
        ))}
        {SUGGESTIONS.map((s) => (
          <button
            key={s.q}
            type="button"
            className="pa-suggest"
            onClick={() => t.ask(s.q)}
            disabled={!t.ready}
            aria-label={`Hỏi: ${s.q}`}
          >
            <span className="pa-suggest-pic" aria-hidden="true">
              <PictureGlyph name={s.pic} size={44} />
            </span>
            <span>{s.q}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <EduThemeProvider>
      <div
        className="pa-talk"
        data-mode={t.mode ?? "loading"}
        data-voice={t.voiceState}
        data-hf={t.handsFree ? t.hfState : undefined}
        data-scene={scene}
        data-doing={doing?.phase}
        data-part={doing?.part}
        data-world={world ? "on" : "off"}
      >
        <AnnieWorld state={annieState} anchorRef={anchorRef} onReady={setWorld} move={ls.move} onMoveEnd={ls.moveEnded} />
        <header className="pa-top">
          {doing || lesson ? (
            <button type="button" className="pa-btn pa-btn--icon pa-home" aria-label="Về với Annie" onClick={() => (doing ? ls.tap("home") : setPutAway(t.illustration.seq))}>
              <Icon name="home" />
            </button>
          ) : null}
          <div className="pa-top-annie">
            <button type="button" className="pa-annie-btn" onClick={annieTap} aria-label={annieLabel} aria-disabled={!speaking && !doing}>
              <AnnieAvatar state={annieState} size={60} />
            </button>
            <span className="pa-status" data-state={statusState} role="status">
              <span className="pa-status-dot" aria-hidden="true" />
              {status}
            </span>
          </div>
          <div className="pa-top-right">
            {t.mode === "mock" ? <span className="pa-chip pa-chip--mock">Thử nghiệm</span> : null}
            <button
              type="button"
              className="pa-btn pa-btn--icon pa-only-wide"
              aria-label="Phụ đề"
              aria-pressed={captions}
              onClick={toggleCaptions}
            >
              <Icon name="captions" />
            </button>
            <button type="button" className="pa-btn pa-parents" aria-label="Thông tin cho ba mẹ" onClick={() => setInfo(true)}>
              <Icon name="info" size={24} />
              Ba mẹ
            </button>
          </div>
        </header>

        <aside className="pa-annie" aria-label="Annie">
          <button ref={anchorRef} type="button" className="pa-annie-btn" onClick={annieTap} aria-label={annieLabel} aria-disabled={!speaking && !doing}>
            <AnnieAvatar state={annieState} size={200} />
          </button>
          {doing ? null : (
            <span className="pa-status" data-state={statusState}>
              <span className="pa-status-dot" aria-hidden="true" />
              {status}
            </span>
          )}
          {captions && bubble ? (
            <p className={`pa-caption${bubble.child ? " pa-caption--child" : ""}`} aria-live="polite">
              <span className="pa-caption-text">{bubble.text}</span>
            </p>
          ) : null}
        </aside>

        <main className="pa-stage" aria-label="Hình minh họa" ref={stageRef}>
          {t.error ? <ErrorCard error={t.error} talk={t} /> : null}
          {doing ? (
            scene === "lesson" ? (
              // Tay bé đang bận giấy bút: chạm bất kỳ đâu trên bảng = xong (nút ngôi sao vẫn là lối cho bàn phím/trình đọc).
              <div className="pa-lesson-tap" onClick={() => ls.tap("star")}>
                <LessonBoard state={doing} demo={ls.demo} onDemoEnd={ls.moveEnded} />
              </div>
            ) : null
          ) : (
            <VisualStage illustration={shown} focusStep={t.focusStep} onAction={t.onStageAction} empty={empty} />
          )}
        </main>

        <footer className="pa-dock">
          {doing ? (
            <LessonChoices state={doing} onTap={ls.tap} />
          ) : (
            <button
              type="button"
              className="pa-mic"
              data-state={mic}
              aria-label={micLabel}
              onClick={onMic}
              disabled={!t.ready}
            >
              {MIC[mic].icon ? (
                <Icon name={MIC[mic].icon!} size={mic === "speaking" ? 44 : 48} />
              ) : (
                <span className="pa-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </button>
          )}
        </footer>

        <VoiceDebugPanel />
        {info ? <InfoModal onClose={() => setInfo(false)} mode={t.mode} /> : null}
      </div>
    </EduThemeProvider>
  );
}

/** Annie trong bài: vui khi khen và kết bài, đang nói thì mấp máy, còn lại đứng chờ bé. */
function lessonAnnie(ls: LessonRun): AnnieState {
  const s = ls.state!;
  if (s.phase === "praise" || s.phase === "ending") return "happy";
  if (s.phase === "asleep") return "idle";
  if (ls.thinking) return "thinking";
  if (s.canTalk && canHear(s)) return "listening";
  return s.audioDone ? "idle" : "speaking";
}

/** Hai hình lớn thay cho chữ: ngôi sao = xong rồi, bàn tay = giúp bé. Mờ khi Annie đang nói câu hướng dẫn. */
function LessonChoices({ state, onTap }: { state: PlayerState; onTap: LessonRun["tap"] }) {
  const { phase } = state;
  const on = phase === "demo" || phase === "waiting" || phase === "talking" || phase === "praise" || phase === "asleep" || phase === "waking";
  if (!on) return <div className="pa-choices" aria-hidden="true" />;
  return (
    <div className="pa-choices" data-invite={phase === "waiting" || undefined} data-ready={canAnswer(state) || phase === "asleep"}>
      <button type="button" className="pa-choice pa-choice--star" aria-label="Xong rồi" onClick={() => onTap("star")}>
        <PictureGlyph name="star" size={84} />
      </button>
      <button type="button" className="pa-choice pa-choice--hand" aria-label="Giúp bé" onClick={() => onTap("hand")}>
        <PictureGlyph name="hand" size={84} />
      </button>
    </div>
  );
}

function ErrorCard({ error, talk }: { error: TalkError; talk: Talk }) {
  const c = errorCopy(error);
  const canRetry = error.code === "network" || error.code === "token" || error.code === "unknown";
  return (
    <div className={`pa-alert${error.code === "illustrate" ? " pa-alert--soft" : ""}`} role="alert">
      <span className="pa-alert-icon">
        <Icon name={c.icon} />
      </span>
      <span className="pa-alert-text" title={error.message}>
        {c.text}
      </span>
      <span className="pa-alert-actions">
        {canRetry ? (
          <button type="button" className="pa-btn" onClick={talk.pressMic}>
            <Icon name="refresh" size={24} />
            Thử lại
          </button>
        ) : null}
        {error.code !== "illustrate" && talk.mode === "live" ? (
          <button type="button" className="pa-btn pa-btn--primary" onClick={talk.typingFallback}>
            <Icon name="gallery" size={24} />
            Dùng thẻ hình
          </button>
        ) : null}
        <button type="button" className="pa-btn pa-btn--icon pa-btn--ghost" aria-label="Đóng" onClick={talk.dismissError}>
          <Icon name="close" />
        </button>
      </span>
    </div>
  );
}

function InfoModal({ onClose, mode }: { onClose: () => void; mode: VoiceSessionMode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="pa-modal" role="dialog" aria-modal="true" aria-labelledby="pa-info-title" onClick={onClose}>
      <div className="pa-modal-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="pa-btn pa-btn--icon pa-btn--ghost pa-modal-close" aria-label="Đóng" onClick={onClose} autoFocus>
          <Icon name="close" />
        </button>
        <h2 id="pa-info-title">Thông tin cho ba mẹ</h2>
        <p>
          {mode === "mock"
            ? "Đang ở chế độ thử nghiệm: bé chạm thẻ câu hỏi, Annie trả lời bằng kịch bản mẫu ngay trên máy."
            : "Giọng bé được gửi tới Google (Gemini) để Annie trả lời ngay. ProAnnie không lưu ghi âm hay lời nói của bé."}
        </p>
        {mode === "live" && LISTEN ? (
          <p>Trong bài làm cùng Annie, mic chỉ nghe lúc Annie chờ bé. Mỗi câu ngắn được gửi tới Google để hiểu “xong rồi”, “khó quá”, “làm lại”. Bản thử: chỉ người lớn dùng.</p>
        ) : null}
        <p>Bé có thể chạm vào Annie hoặc nút tay để ngắt lời. Nút phụ đề bật/tắt chữ cạnh Annie.</p>
        <p className="pa-legal">Luật BVDLCN 91/2025 · NĐ 356/2025. Bản v1 — cần luật sư rà soát.</p>
        <Link href="/parents" className="pa-btn pa-btn--primary">
          Vào góc ba mẹ
        </Link>
        <button
          type="button"
          className="pa-btn"
          onClick={() => {
            clearConsent();
            window.location.assign("/");
          }}
        >
          Xem lại màn hình đồng ý
        </button>
      </div>
    </div>
  );
}

type VoiceSessionMode = "live" | "mock" | null;
