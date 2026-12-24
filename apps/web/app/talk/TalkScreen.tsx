"use client";
/**
 * Màn trò chuyện = bàn học 3D của Annie (spec 2026-12-24). Đồ vật trên bàn là giao diện; chữ duy nhất là câu Annie đang
 * nói, ở mép bàn dưới cùng. Cốc = nói / xin giúp, chuông = xong, nhà nhỏ = về bàn, chìa khóa = ba mẹ (giữ 1 giây).
 * Câu trả lời dựng thẳng từ kế hoạch (compileStage), không gọi AI lần hai. Không có WebGL → Annie SVG và nút thường.
 * Bé mầm non chưa biết chữ nên KHÔNG có ô gõ. `?q=…` tự hỏi khi mở trang (QA, chỉ chế độ thử nghiệm).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Lesson } from "@proannie/contracts";
import { AnnieAvatar, EduThemeProvider, type AnnieState } from "@proannie/edukit";
import type { StageChoice } from "@proannie/edukit/stage";
import type { VoiceSession } from "@/voice";
import { shortCaption, useTalk, type TalkError } from "@/session/useTalk";
import { clearConsent, consentGiven } from "@/session/consent";
import { AnnieDesk, HoldButton, type DeskAnswer } from "@/world/AnnieDesk";
import type { DeskTap, MenuKey } from "@/world/desk/types";
import { MENU_ASK, MENU_LESSON, deskView, menuFor } from "@/world/deskShot";
import { isDraft, lessonsFor } from "@/lessons";
import { LessonBoard } from "@/lessons/LessonBoard";
import { createLessonEar, type LessonEar } from "@/lessons/ear";
import { useLesson, type LessonRun } from "@/lessons/useLesson";
import { canAnswer, canHear } from "@/lessons/player";
import { lessonVoiceAvailable, type LessonVoice } from "@/lessons/voice";
import { VoiceDebugPanel } from "./VoiceDebugPanel";

const CAPTIONS_KEY = "proannie.captions";
const PARENTS_LABEL = "Thông tin cho ba mẹ";

const LESSONS = lessonsFor(process.env.NODE_ENV === "production");

/** [DEMO Gemini] Nghe lệnh của bé trong bài. Bật sẵn khi chạy dev; production phải tự bật bằng build arg. */
const LISTEN = process.env.NEXT_PUBLIC_LESSON_LISTEN ? process.env.NEXT_PUBLIC_LESSON_LISTEN === "1" : process.env.NODE_ENV === "development";

/** Lỗi nói như Annie nói: một câu, kèm việc bé làm được ngay. */
function errorSentence(e: TalkError): string {
  switch (e.code) {
    case "mic_denied":
      return "Mic chưa mở được. Bé chạm một món trên bàn nhé!";
    case "network":
    case "token":
      return "Mất kết nối rồi. Bé chạm vào cốc để thử lại nhé!";
    default:
      return "Annie hơi trục trặc. Bé chạm vào cốc thử lại nhé!";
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
  /** Ẩn bài khi máy không phát được tiếng Việt (mặc định ở production: bé không đọc được chữ). */
  requireVoice?: boolean;
}

export function TalkScreen({ forceMock, createSession, lessons = LESSONS, lessonVoice, lessonEar, requireVoice = process.env.NODE_ENV === "production" }: TalkScreenProps) {
  const t = useTalk({ forceMock, createSession });
  const [captions, setCaptions] = useState(true);
  const [info, setInfo] = useState(false);
  /** Câu trả lời (theo planId) mà bé đã chạm nhà để cất đi. */
  const [putAway, setPutAway] = useState<number | null>(null);
  /** null = đang dựng bàn 3D; false = dùng nút thường. */
  const [world, setWorld] = useState<boolean | null>(null);
  const [answered, setAnswered] = useState<DeskAnswer | null>(null);
  const answerSeq = useRef(0);
  const [ear] = useState(() => lessonEar ?? (LISTEN ? createLessonEar() : null));
  // Chế độ thử nghiệm không gọi mạng nên cũng không nghe.
  const ls = useLesson({ world: world === true, voice: lessonVoice, ear: t.mode === "live" || lessonEar ? ear : null });
  const doing = ls.state;
  const [voiceOk, setVoiceOk] = useState(!requireVoice);
  useEffect(() => {
    let alive = true;
    if (requireVoice) void lessonVoiceAvailable().then((ok) => alive && setVoiceOk(ok));
    return () => void (alive = false);
  }, [requireVoice]);
  const offered = voiceOk ? lessons : [];
  const menuKey = menuFor(offered.map((l) => l.id)).join();
  const menu = useMemo(() => menuKey.split(",") as MenuKey[], [menuKey]);

  useEffect(() => {
    if (!consentGiven()) window.location.replace("/");
    setCaptions(readCaptionsPref());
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

  const speaking = t.voiceState === "speaking";
  const staged = !doing && t.plan !== null && putAway !== t.planId;

  const startLesson = (l: Lesson) => {
    t.suspend();
    ls.start(l);
  };
  const ask = (question: string) => {
    if (t.ready) t.ask(question);
  };
  const cupTap = () => {
    if (doing) return ls.tap("hand");
    // Mic bị chặn: chạm cốc = thôi xin mic, hỏi bằng đồ trên bàn.
    if (t.error?.code === "mic_denied") return t.typingFallback();
    t.pressMic();
  };
  const annieTap = () => {
    if (doing) return ls.tap("annie");
    if (speaking) t.interrupt();
  };
  const goHome = () => {
    if (doing) return ls.tap("home");
    if (speaking || t.voiceState === "thinking") t.interrupt();
    setPutAway(t.planId);
  };
  const choose = (choice: StageChoice, index: number) => {
    if (t.answerQuiz(choice)) setAnswered({ id: ++answerSeq.current, index, correct: choice.correct });
  };

  const onTap = (tap: DeskTap) => {
    switch (tap.on) {
      case "menu": {
        if (doing) return;
        if (tap.key in MENU_ASK) return ask(MENU_ASK[tap.key as keyof typeof MENU_ASK]);
        const lesson = offered.find((l) => l.id === MENU_LESSON[tap.key as keyof typeof MENU_LESSON]);
        if (lesson) startLesson(lesson);
        return;
      }
      case "control":
        if (tap.key === "key") return setInfo(true);
        if (tap.key === "cup") return cupTap();
        if (tap.key === "home") return goHome();
        if (doing) ls.tap("star");
        return;
      case "board":
        if (doing) ls.tap("star");
        return;
      case "annie":
        return annieTap();
      case "choice":
        return choose(tap.choice, tap.index);
    }
  };

  const micLabel = t.handsFree && t.hfState === "off"
    ? "Bật Annie (sau đó gọi “Annie ơi”)"
    : t.handsFree && t.hfState === "asleep"
      ? "Đánh thức Annie"
      : t.childTurn
        ? "Gửi lời cho Annie"
        : t.mode === "mock" && speaking
          ? "Chạm để ngắt lời"
          : "Nói chuyện với Annie";
  const annieLabel = speaking && !doing ? "Annie đang nói. Chạm để ngắt lời" : "Annie";
  const labelFor = (tap: DeskTap): string | undefined => {
    if (tap.on === "annie") return annieLabel;
    if (tap.on === "board") return "Xong rồi";
    if (tap.on === "choice") return tap.choice.label;
    if (tap.on === "control") return tap.key === "key" ? PARENTS_LABEL : tap.key === "cup" ? (doing ? "Giúp bé" : micLabel) : tap.key === "home" ? "Về với Annie" : "Xong rồi";
    if (tap.key in MENU_ASK) return `Hỏi: ${MENU_ASK[tap.key as keyof typeof MENU_ASK]}`;
    const lesson = offered.find((l) => l.id === MENU_LESSON[tap.key as keyof typeof MENU_LESSON]);
    return lesson && `Làm cùng Annie: ${lesson.title}`;
  };

  const annieState = doing ? lessonAnnie(ls) : t.annieState;
  const view = deskView({
    menu,
    answer: staged ? { id: t.planId, script: t.script, beat: t.focusStep, quizOpen: t.quizOpen } : null,
    lesson: doing ? { state: doing, demo: ls.demo, thinking: ls.thinking } : null,
    voice: {
      ready: t.ready,
      voiceState: t.voiceState,
      childTurn: t.childTurn,
      handsFreeAwake: t.handsFree && t.hfState === "awake",
      error: t.error !== null,
    },
  });

  // Một chỗ chữ duy nhất: câu Annie đang nói.
  const said = doing
    ? ls.line
    : t.cue === "redirect" && !speaking
      ? "Mình hỏi chuyện khác nhé!"
      : t.childTurn
        ? "Annie đang nghe đây!"
        : t.handsFree && t.hfState === "asleep"
          ? "Bé gọi “Annie ơi” nhé!"
          : t.caption || (!staged && t.ready && !t.childText ? "Chào bé! Bé muốn hỏi Annie gì nào?" : "");
  const caption = t.error && !doing ? errorSentence(t.error) : captions ? shortCaption(said) : "";

  // Đứng làm mẫu bằng động tác thì "play"; còn lại bài ở trên bàn ("lesson").
  const onStage = doing && world === true && ls.move && doing.phase !== "asleep";
  const scene = doing ? (onStage ? "play" : "lesson") : staged ? "lesson" : "hero";

  return (
    <EduThemeProvider>
      <main
        className="pa-talk dk"
        data-mode={t.mode ?? "loading"}
        data-voice={t.voiceState}
        data-hf={t.handsFree ? t.hfState : undefined}
        data-scene={scene}
        data-doing={doing?.phase}
        data-part={doing?.part}
        data-world={world === true ? "on" : "off"}
        aria-label="Bàn học của Annie"
      >
        <AnnieDesk
          shot={view.shot}
          cup={view.cup}
          annie={annieState}
          move={ls.move}
          onMoveEnd={ls.moveEnded}
          onDemoEnd={ls.moveEnded}
          answer={answered}
          onTap={onTap}
          onReady={setWorld}
          labelFor={labelFor}
        />

        {world === false ? (
          <div className="dk-plain">
            <button type="button" className="dk-plain-annie" onClick={annieTap} aria-label={annieLabel} aria-disabled={!speaking && !doing}>
              <AnnieAvatar state={annieState} size={180} />
            </button>
            {doing ? (
              <>
                {/* Tay bé đang bận giấy bút: chạm bất kỳ đâu trên hình = xong. */}
                <div className="dk-plain-board" onClick={() => ls.tap("star")}>
                  <LessonBoard state={doing} demo={ls.demo} onDemoEnd={ls.moveEnded} />
                </div>
                <div className="dk-plain-row">
                  {doing.phase !== "intro" && doing.phase !== "ending" && doing.phase !== "share" && doing.phase !== "bye" ? (
                    <>
                      <button type="button" className="dk-btn dk-btn--main" data-ready={canAnswer(doing) || doing.phase === "asleep"} onClick={() => ls.tap("star")}>
                        Xong rồi
                      </button>
                      <button type="button" className="dk-btn" onClick={() => ls.tap("hand")}>
                        Giúp bé
                      </button>
                    </>
                  ) : null}
                  <button type="button" className="dk-btn" onClick={goHome}>
                    Về với Annie
                  </button>
                </div>
              </>
            ) : (
              <>
                {staged ? (
                  <div className="dk-plain-row" role="group" aria-label="Chọn đáp án">
                    {t.quizOpen
                      ? t.script?.quiz?.choices.map((c, i) => (
                          <button key={c.label} type="button" className="dk-btn" onClick={() => choose(c, i)}>
                            {c.label}
                          </button>
                        ))
                      : null}
                    <button type="button" className="dk-btn" onClick={goHome}>
                      Về với Annie
                    </button>
                  </div>
                ) : (
                  <div className="dk-plain-row" role="group" aria-label="Làm cùng Annie và câu hỏi gợi ý">
                    {offered.map((l) => (
                      <button key={l.id} type="button" className="dk-btn" onClick={() => startLesson(l)} aria-label={`Làm cùng Annie: ${l.title}`}>
                        {l.title}
                        {isDraft(l) ? <span className="pa-draft">Nháp</span> : null}
                      </button>
                    ))}
                    {Object.values(MENU_ASK).map((q) => (
                      <button key={q} type="button" className="dk-btn" onClick={() => ask(q)} disabled={!t.ready} aria-label={`Hỏi: ${q}`}>
                        {q}
                      </button>
                    ))}
                  </div>
                )}
                <div className="dk-plain-row">
                  <button type="button" className="dk-btn dk-btn--main dk-cup" data-state={view.cup} aria-label={micLabel} onClick={cupTap} disabled={!t.ready}>
                    {micLabel}
                  </button>
                  <HoldButton className="dk-btn" aria-label={PARENTS_LABEL} onHold={() => setInfo(true)}>
                    Ba mẹ
                  </HoldButton>
                </div>
              </>
            )}
          </div>
        ) : null}

        {caption ? (
          <p className="dk-caption" {...(t.error && !doing ? { role: "alert", title: t.error.message } : { "aria-live": "polite" as const })}>
            <span>{caption}</span>
          </p>
        ) : null}

        <VoiceDebugPanel />
        {info ? (
          <InfoModal onClose={() => setInfo(false)} mode={t.mode} captions={captions} onCaptions={toggleCaptions} drafts={offered.filter(isDraft)} />
        ) : null}
      </main>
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

interface InfoModalProps {
  onClose: () => void;
  mode: "live" | "mock" | null;
  captions: boolean;
  onCaptions: () => void;
  drafts: Lesson[];
}

/** Tờ giấy cho ba mẹ: mọi chữ không dành cho bé nằm ở đây. */
function InfoModal({ onClose, mode, captions, onCaptions, drafts }: InfoModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="dk-modal" role="dialog" aria-modal="true" aria-labelledby="dk-info-title" onClick={onClose}>
      <div className="dk-paper" onClick={(e) => e.stopPropagation()}>
        <h2 id="dk-info-title">{PARENTS_LABEL}</h2>
        {mode === "mock" ? <p className="dk-mock">Đang ở chế độ thử nghiệm: Annie trả lời bằng kịch bản mẫu ngay trên máy.</p> : null}
        {mode === "live" ? <p>Giọng bé được gửi tới Google (Gemini) để Annie trả lời ngay. ProAnnie không lưu ghi âm hay lời nói của bé.</p> : null}
        {mode === "live" && LISTEN ? (
          <p>Trong bài làm cùng Annie, mic chỉ nghe lúc Annie chờ bé. Mỗi câu ngắn được gửi tới Google để hiểu “xong rồi”, “khó quá”, “làm lại”. Bản thử: chỉ người lớn dùng.</p>
        ) : null}
        <p>Cốc giấy để nói chuyện hoặc xin giúp, chuông là xong rồi, nhà nhỏ về bàn. Chạm Annie để ngắt lời.</p>
        {drafts.length ? <p>Bài nháp chưa duyệt: {drafts.map((l) => l.title).join(", ")}.</p> : null}
        <label className="dk-check">
          <input type="checkbox" checked={captions} onChange={onCaptions} />
          Phụ đề lời Annie
        </label>
        <p className="dk-legal">Luật BVDLCN 91/2025 · NĐ 356/2025. Bản v1 — cần luật sư rà soát.</p>
        <button type="button" className="dk-btn dk-btn--main" onClick={onClose} autoFocus>
          Đóng
        </button>
        <div className="dk-paper-links">
          <Link href="/parents">Vào góc ba mẹ</Link>
          <button
            type="button"
            className="dk-link"
            onClick={() => {
              clearConsent();
              window.location.assign("/");
            }}
          >
            Xem lại màn hình đồng ý
          </button>
        </div>
      </div>
    </div>
  );
}
