"use client";
/**
 * Màn hình trò chuyện (design-system §7.1–7.3): cột Annie + sân khấu hình + dock mic.
 * Chế độ mock: ô gõ chữ + thẻ câu hỏi mẫu. Lỗi: thẻ thân thiện (mic bị chặn → gõ chữ).
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AnnieAvatar, EduThemeProvider, PictureGlyph, type AnnieState } from "@proannie/edukit";
import { MOCK_SAMPLE_QUESTIONS, type VoiceSession } from "@/voice";
import { useTalk, type Talk, type TalkError } from "@/session/useTalk";
import { clearConsent, consentGiven } from "@/session/consent";
import { VisualStage } from "@/stage/VisualStage";
import { Icon, type IconName } from "@/stage/icons";
import { VoiceDebugPanel } from "./VoiceDebugPanel";

const CAPTIONS_KEY = "proannie.captions";

/** Thẻ gợi ý: biểu tượng đi trước chữ (chữ cho phụ huynh đọc kèm). */
const SUGGESTIONS: { q: string; pic: string }[] = [
  { q: MOCK_SAMPLE_QUESTIONS[0], pic: "rain" },
  { q: MOCK_SAMPLE_QUESTIONS[1], pic: "apple" },
  { q: MOCK_SAMPLE_QUESTIONS[3], pic: "frog" },
  { q: MOCK_SAMPLE_QUESTIONS[4], pic: "sprout" },
  { q: MOCK_SAMPLE_QUESTIONS[5], pic: "clock" },
  { q: MOCK_SAMPLE_QUESTIONS[7], pic: "triangle" },
];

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
      return { text: "Micro chưa bật. Mình gõ chữ nhé!", icon: "mic-off" };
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
}

export function TalkScreen({ forceMock, createSession }: TalkScreenProps) {
  const t = useTalk({ forceMock, createSession });
  const [captions, setCaptions] = useState(true);
  const [info, setInfo] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const prevVoice = useRef(t.voiceState);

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

  // Ô gõ: chế độ mock, hoặc live khi mic lỗi (vẫn là giọng Annie qua Gemini).
  const typing = t.mode === "mock" || t.textOnly;
  const mic = micVisual(t);
  const micLabel = t.handsFree && t.hfState === "off"
    ? "Bật Annie (sau đó gọi “Annie ơi”)"
    : t.handsFree && t.hfState === "asleep"
      ? "Đánh thức Annie"
      : MIC[mic].label;
  const speaking = t.voiceState === "speaking";

  const onMic = () => {
    if (t.textOnly && !speaking) {
      inputRef.current?.focus();
      return;
    }
    if (typing && !speaking) {
      t.pressMic();
      inputRef.current?.focus();
      return;
    }
    if (mic === "error") {
      t.typingFallback();
      return;
    }
    t.pressMic();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    t.ask(draft);
    setDraft("");
  };

  const annieTap = () => {
    if (speaking) t.interrupt();
  };

  const bubble =
    t.cue === "redirect" && !speaking
      ? { text: "Mình hỏi chuyện khác nhé!", child: false }
      : t.caption
        ? { text: t.caption, child: false }
        : t.childText && (t.voiceState === "thinking" || t.voiceState === "listening")
          ? { text: t.childText, child: true }
          : null;

  const annieLabel = speaking ? "Annie đang nói. Chạm để ngắt lời" : "Annie";
  const status = statusText(t);
  const statusState = t.annieState === "happy" ? "happy" : t.voiceState;

  const empty = (
    <div className="pa-empty">
      <AnnieAvatar state={t.annieState} size={120} />
      <p className="pa-empty-title">Bé hỏi Annie nhé!</p>
      <div className="pa-suggests" role="group" aria-label="Câu hỏi gợi ý">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.q}
            type="button"
            className="pa-suggest"
            onClick={() => t.ask(s.q)}
            disabled={!t.ready}
            aria-label={`Hỏi: ${s.q}`}
          >
            <PictureGlyph name={s.pic} size={52} />
            <span>{s.q}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <EduThemeProvider>
      <div className="pa-talk" data-mode={t.mode ?? "loading"} data-voice={t.voiceState} data-hf={t.handsFree ? t.hfState : undefined}>
        <header className="pa-top">
          <nav className="pa-top-nav" aria-label="Điều hướng">
            <Link href="/gallery" className="pa-btn pa-btn--icon" aria-label="Thư viện hình">
              <Icon name="gallery" />
            </Link>
          </nav>
          <div className="pa-top-annie">
            <button type="button" className="pa-annie-btn" onClick={annieTap} aria-label={annieLabel} aria-disabled={!speaking}>
              <AnnieAvatar state={t.annieState} size={60} />
            </button>
            <span className="pa-status" data-state={statusState} role="status">
              <span className="pa-status-dot" aria-hidden="true" />
              {status}
            </span>
          </div>
          <div className="pa-top-right">
            {t.mode === "mock" ? <span className="pa-chip pa-chip--mock">Thử nghiệm</span> : null}
            <Link href="/gallery" className="pa-btn pa-btn--icon pa-btn--ghost pa-only-phone" aria-label="Thư viện hình">
              <Icon name="gallery" />
            </Link>
            <button
              type="button"
              className="pa-btn pa-btn--icon pa-btn--ghost pa-only-wide"
              aria-label="Phụ đề"
              aria-pressed={captions}
              onClick={toggleCaptions}
            >
              <Icon name="captions" />
            </button>
            <button type="button" className="pa-btn pa-btn--icon pa-btn--ghost" aria-label="Thông tin cho ba mẹ" onClick={() => setInfo(true)}>
              <Icon name="info" />
            </button>
          </div>
        </header>

        <aside className="pa-annie" aria-label="Annie">
          <button type="button" className="pa-annie-btn" onClick={annieTap} aria-label={annieLabel} aria-disabled={!speaking}>
            <AnnieAvatar state={t.annieState} size={200} />
          </button>
          <span className="pa-status" data-state={statusState}>
            <span className="pa-status-dot" aria-hidden="true" />
            {status}
          </span>
          {captions && bubble ? (
            <p className={`pa-caption${bubble.child ? " pa-caption--child" : ""}`} aria-live="polite">
              <span className="pa-caption-text">{bubble.text}</span>
            </p>
          ) : null}
        </aside>

        <main className="pa-stage" aria-label="Hình minh họa" ref={stageRef}>
          {t.error ? <ErrorCard error={t.error} talk={t} /> : null}
          <VisualStage illustration={t.illustration} focusStep={t.focusStep} onAction={t.onStageAction} empty={empty} />
        </main>

        <footer className="pa-dock">
          {typing ? (
            <form className="pa-type" onSubmit={submit}>
              <input
                ref={inputRef}
                className="pa-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Bé hỏi Annie gì nào?"
                aria-label="Câu hỏi cho Annie"
                enterKeyHint="send"
                autoComplete="off"
              />
              <button type="submit" className="pa-btn pa-btn--icon pa-btn--primary" aria-label="Gửi câu hỏi" disabled={!draft.trim() || !t.ready}>
                <Icon name="send" />
              </button>
            </form>
          ) : null}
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
        </footer>

        <VoiceDebugPanel />
        {info ? <InfoModal onClose={() => setInfo(false)} mode={t.mode} /> : null}
      </div>
    </EduThemeProvider>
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
            <Icon name="keyboard" size={24} />
            Gõ chữ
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
            ? "Đang ở chế độ thử nghiệm: bé gõ câu hỏi, Annie trả lời bằng kịch bản mẫu ngay trên máy."
            : "Giọng bé được gửi tới Google (Gemini) để Annie trả lời ngay. ProAnnie không lưu ghi âm hay lời nói của bé."}
        </p>
        <p>Bé có thể chạm vào Annie hoặc nút tay để ngắt lời. Nút phụ đề bật/tắt chữ cạnh Annie.</p>
        <p className="pa-legal">Luật BVDLCN 91/2025 · NĐ 356/2025. Bản v1 — cần luật sư rà soát.</p>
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
