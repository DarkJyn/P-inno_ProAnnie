"use client";
/**
 * Màn trò chuyện = bàn học 3D của Annie (spec 2026-12-24). Đồ vật trên bàn là giao diện; chữ duy nhất là câu Annie đang
 * nói, ở mép bàn dưới cùng. Cốc = nói / xin giúp, chuông = xong, nhà nhỏ = về bàn, chìa khóa = ba mẹ (giữ 1 giây).
 * Câu trả lời dựng thẳng từ kế hoạch (compileStage), không gọi AI lần hai. Không có WebGL → Annie SVG và nút thường.
 * Bé mầm non chưa biết chữ nên KHÔNG có ô gõ. `?q=…` tự hỏi khi mở trang (QA, chỉ chế độ thử nghiệm).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Lesson } from "@proannie/contracts";
import { AnnieAvatar, EduThemeProvider, type AnnieState } from "@proannie/edukit";
import type { StageChoice } from "@proannie/edukit/stage";
import type { VoiceSession } from "@/voice";
import { shortCaption, useTalk, type TalkError } from "@/session/useTalk";
import { clearConsent, consentGiven, micAllowed, setMicAllowed } from "@/session/consent";
import { turnEnabled } from "@/turn/enabled";
import { AnnieDesk, HoldButton, type DeskAnswer } from "@/world/AnnieDesk";
import type { DeskTap, MenuKey } from "@/world/desk/types";
import { MENU_ASK, MENU_LESSON, childsTurn, deskView, menuFor } from "@/world/deskShot";
import { bellCueMs } from "@/lessons/bell";
import { GUIDES } from "@/lessons/common";
import { GOOGLE_TERMS, TRIAL_NOTICE } from "@/session/consent";
import { isDraft, lessonsFor } from "@/lessons";
import { createLessonVoice } from "@/lessons/voice";
import { ChoiceArt, MenuArt, StepArt } from "./PlainArt";
import { LessonBoard } from "@/lessons/LessonBoard";
import { createLessonEar, type LessonEar } from "@/lessons/ear";
import { useLesson, type LessonRun } from "@/lessons/useLesson";
import { canAnswer, canHear } from "@/lessons/player";
import { lessonVoiceAvailable, type LessonVoice } from "@/lessons/voice";
import { VoiceDebugPanel } from "./VoiceDebugPanel";

const CAPTIONS_KEY = "proannie.captions";
const PARENTS_LABEL = "Thông tin cho ba mẹ";
/** Chạm đúp cốc: cú thứ hai không được gửi đi một lượt nói rỗng. */
const CUP_DEBOUNCE_MS = 400;
/** Lời nhắc ngắn khi cốc không làm được gì thêm (không dùng mic). */
const NUDGE_MS = 4000;
/** Annie nghĩ hay kết nối lâu hơn ngần này thì có lời trấn an. */
const SLOW_MS = 2500;
/** Lời dặn trong bài là một câu trọn, cho dài hơn lời trò chuyện để không bị cắt giữa chừng (vẫn vừa 2 dòng). */
const LESSON_CAPTION = 72;

const ASK_ART: Record<keyof typeof MENU_ASK, string> = { "ask-rain": "rain", "ask-sum": "apple", "ask-plant": "sprout" };

const LESSONS = lessonsFor(process.env.NODE_ENV === "production");

/** [DEMO Gemini] Nghe lệnh của bé trong bài. Bật sẵn khi chạy dev; production phải tự bật bằng build arg. */
const LISTEN = process.env.NEXT_PUBLIC_LESSON_LISTEN ? process.env.NEXT_PUBLIC_LESSON_LISTEN === "1" : process.env.NODE_ENV === "development";

/** Lỗi nói như Annie nói: một câu, kèm việc bé làm được ngay. */
function errorSentence(e: TalkError): string {
  switch (e.code) {
    case "mic_denied":
      return GUIDES.micDenied;
    case "network":
    case "token":
      return GUIDES.offline;
    default:
      return GUIDES.trouble;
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
  /** Ba mẹ chọn không dùng mic. */
  noMic?: boolean;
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

export function TalkScreen({ forceMock, noMic: noMicAsked = false, createSession, lessons = LESSONS, lessonVoice, lessonEar, requireVoice = process.env.NODE_ENV === "production" }: TalkScreenProps) {
  // Ba mẹ đã tắt mic thì URL nào cũng không xin mic. (Lần vẽ đầu không phụ thuộc giá trị này nên không lệch hydrate.)
  const [noMic] = useState(() => noMicAsked || (typeof window !== "undefined" && !micAllowed()));
  const t = useTalk({ forceMock, noMic, createSession });
  const [nudge, setNudge] = useState(false);
  /** Tăng mỗi lần bé chạm cốc mà lời dặn vẫn vậy: Annie nói lại, không để cú chạm rơi vào im lặng. */
  const [sayAgain, setSayAgain] = useState(0);
  const lastCup = useRef(0);
  const [captions, setCaptions] = useState(true);
  const [info, setInfo] = useState(false);
  /** Câu trả lời (theo planId) mà bé đã chạm nhà để cất đi. */
  const [putAway, setPutAway] = useState<number | null>(null);
  /** null = đang dựng bàn 3D; false = dùng nút thường. */
  const [world, setWorld] = useState<boolean | null>(null);
  const [answered, setAnswered] = useState<DeskAnswer | null>(null);
  const answerSeq = useRef(0);
  const [ear] = useState(() => lessonEar ?? (LISTEN && !noMic ? createLessonEar() : null));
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
    // Bản công khai không tự hỏi theo link, kẻo một đường link tiêu lượt Gemini của cả nhà.
    const turnTrial = process.env.NODE_ENV === "development" && turnEnabled();
    if (!t.ready || (t.mode !== "mock" && !turnTrial) || autoAsked.current) return;
    autoAsked.current = true;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) t.ask(q);
  }, [t.ready, t.mode, t]);

  useEffect(() => {
    if (!nudge) return;
    const timer = setTimeout(() => setNudge(false), NUDGE_MS);
    return () => clearTimeout(timer);
  }, [nudge, sayAgain]);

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

  // Tờ thông tin mở: mọi thứ đang nói, đang nghe đều dừng; đóng lại thì tiêu điểm về chỗ cũ.
  const opener = useRef<HTMLElement | null>(null);
  const openInfo = () => {
    opener.current = document.activeElement as HTMLElement | null;
    moveOn();
    t.leave();
    ls.setPaused(true);
    setInfo(true);
  };
  const { setPaused } = ls;
  const closeInfo = useCallback(() => {
    setInfo(false);
    setPaused(false);
    setTimeout(() => opener.current?.focus(), 0);
  }, [setPaused]);

  // Lời dặn khi lỗi / không mic. Bé làm việc khác thì thôi ngay: không chồng tiếng Annie, không che câu Annie nói.
  const [teller] = useState(() => lessonVoice ?? createLessonVoice());
  const telling = useRef(false);
  const hush = useCallback(() => {
    if (!telling.current) return;
    telling.current = false;
    teller.stop();
  }, [teller]);
  const moveOn = () => {
    hush();
    setNudge(false);
  };

  const startLesson = (l: Lesson) => {
    if (ls.isStarting()) return;
    moveOn();
    t.suspend();
    ls.start(l);
  };
  const ask = (question: string) => {
    if (ls.isStarting()) return;
    moveOn();
    t.ask(question);
  };
  const cupTap = () => {
    if (ls.isStarting()) return;
    const now = Date.now();
    if (now - lastCup.current < CUP_DEBOUNCE_MS) return;
    lastCup.current = now;
    if (doing) return ls.tap("hand");
    // Không mic (ba mẹ tắt, hoặc trình duyệt chặn): không bao giờ xin lại từ tay bé.
    if (t.textOnly && t.mode === "live") {
      if (speaking) return t.interrupt();
      setNudge(true);
      setSayAgain((n) => n + 1);
      // Đứt mạng: "chạm vào cốc để thử lại" phải thử lại thật. Mic bị chặn thì chỉ nhắc lại, không xin nữa.
      if (t.error && t.error.code !== "mic_denied") t.reconnect();
      return;
    }
    // Mock không có mic: chạm cốc chỉ để thôi báo lỗi.
    if (t.error?.code === "mic_denied") return t.typingFallback();
    t.pressMic();
  };
  const annieTap = () => {
    if (doing) return ls.tap("annie");
    if (speaking) t.interrupt();
    else setSayAgain((n) => n + 1); // gọi Annie lúc rảnh: Annie mời lại, không để cú chạm rơi vào im lặng
  };
  const goHome = () => {
    if (doing) return ls.tap("home");
    moveOn();
    t.leave();
    setPutAway(t.planId);
  };
  const choose = (choice: StageChoice, index: number) => {
    moveOn();
    if (t.answerQuiz(choice)) setAnswered({ id: ++answerSeq.current, index, correct: choice.correct });
  };

  // Trả lời bằng lời thì vật trên bàn cũng phản ứng như khi chạm.
  const { spokenAnswer } = t;
  useEffect(() => {
    if (spokenAnswer) setAnswered({ id: ++answerSeq.current, index: spokenAnswer.index, correct: spokenAnswer.correct });
  }, [spokenAnswer]);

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
        if (tap.key === "key") return openInfo();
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
      reviewing: t.reviewing,
    },
  });

  // Một chỗ chữ duy nhất: câu Annie đang nói. Đã cất hình về nhà thì không lặp lại câu cũ.
  const putBack = t.plan !== null && !staged && !speaking;
  const pondering = !doing && !t.childTurn && t.mode === "live" && (t.voiceState === "connecting" || t.voiceState === "thinking");
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pondering) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pondering]);
  const [played, setPlayed] = useState(false);
  if (doing && !played) setPlayed(true);
  const resting = !doing && !speaking && !t.childTurn && !pondering && t.ready && !(t.handsFree && t.hfState !== "off");
  /** Câu Annie mời bé: có chữ là có tiếng. */
  const prompt = slow
    ? GUIDES.hold
    : !resting
      ? null
      : t.cue === "redirect"
        ? GUIDES.redirect
        : putBack || (played && !staged && !t.caption && !t.childText)
          ? GUIDES.again
          : !staged && !t.caption && !t.childText
            ? GUIDES.greet
            : null;
  const said = doing
    ? ls.line
    : nudge
      ? GUIDES.noMic
      : prompt
        ? prompt
      : t.childTurn
        ? "Annie đang nghe đây!"
        : t.handsFree && t.hfState === "asleep"
          ? "Bé gọi “Annie ơi” nhé!"
          : putBack ? "" : t.caption;
  const guide = doing || speaking ? null : t.error ? errorSentence(t.error) : nudge ? GUIDES.noMic : null;
  const caption = guide ?? (captions || nudge ? shortCaption(said, doing ? LESSON_CAPTION : undefined) : "");

  // Bé chưa biết đọc: lời dặn khi lỗi / không mic phải được NÓI, không chỉ viết.
  const tell = guide ?? (info || world === null ? null : prompt);
  useEffect(() => {
    if (!tell) return;
    telling.current = true;
    teller.say(tell, () => void (telling.current = false));
    return hush;
  }, [tell, sayAgain, teller, hush]);
  useEffect(() => {
    if (speaking) setNudge(false);
  }, [speaking]);

  // Annie nói tới chuông thì chuông nhảy lên.
  const [ring, setRing] = useState(0);
  const said$ = useRef("");
  said$.current = ls.line;
  const cue = doing?.cue;
  useEffect(() => {
    const at = cue === undefined ? null : bellCueMs(said$.current);
    if (at === null) return;
    const timer = setTimeout(() => setRing((n) => n + 1), at);
    return () => clearTimeout(timer);
  }, [cue]);

  // Đứng làm mẫu bằng động tác thì "play"; còn lại bài ở trên bàn ("lesson").
  // Không 3D: Annie vẽ phẳng, miệng lúc "chờ" hay "đang nói" đứng hình trông như buồn → trong bài luôn tươi.
  const plainAnnie: AnnieState = doing && doing.phase !== "asleep" ? "happy" : annieState;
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
          ring={ring}
          // Lời cũ dặn "chạm vào màn hình": trong lượt của bé, chạm chỗ trống cũng là xong.
          // Lúc rảnh: Annie nhắc lại lời mời (trình duyệt hay chặn tiếng cho tới cú chạm đầu tiên).
          onEmptyTap={() => {
            if (!doing) setSayAgain((n) => n + 1);
            else if (childsTurn(doing)) ls.tap("star");
          }}
          onReady={setWorld}
          labelFor={labelFor}
        />

        {world === false ? (
          <div className="dk-plain">
            <button type="button" className="dk-plain-annie" onClick={annieTap} aria-label={annieLabel} aria-disabled={!speaking && !doing && !prompt}>
              <AnnieAvatar state={plainAnnie} size={doing || staged ? 112 : 160} />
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
                {staged && t.plan ? <StepArt plan={t.plan} step={t.focusStep} /> : null}
                {staged ? (
                  <div className="dk-plain-row" role="group" aria-label="Chọn đáp án">
                    {t.quizOpen
                      ? t.script?.quiz?.choices.map((c, i) => (
                          <button key={c.label} type="button" className="dk-btn dk-btn--art" onClick={() => choose(c, i)}>
                            <ChoiceArt choice={c} />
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
                      <button key={l.id} type="button" className="dk-btn dk-btn--art" onClick={() => startLesson(l)} aria-label={`Làm cùng Annie: ${l.title}`}>
                        <MenuArt name={l.picture} />
                        {l.title}
                        {isDraft(l) ? <span className="pa-draft">Nháp</span> : null}
                      </button>
                    ))}
                    {Object.entries(MENU_ASK).map(([key, q]) => (
                      <button key={q} type="button" className="dk-btn dk-btn--art" onClick={() => ask(q)} disabled={!t.ready} aria-label={`Hỏi: ${q}`}>
                        <MenuArt name={ASK_ART[key as keyof typeof MENU_ASK]} />
                        {q}
                      </button>
                    ))}
                  </div>
                )}
                <div className="dk-plain-row">
                  <button type="button" className="dk-btn dk-btn--main dk-cup" data-state={view.cup} aria-label={micLabel} onClick={cupTap} disabled={!t.ready}>
                    {micLabel}
                  </button>
                  <HoldButton className="dk-btn" aria-label={PARENTS_LABEL} onHold={openInfo}>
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
          <InfoModal onClose={closeInfo} mode={t.mode} noMic={noMic} captions={captions} onCaptions={toggleCaptions} drafts={offered.filter(isDraft)} />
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
  noMic: boolean;
  captions: boolean;
  onCaptions: () => void;
  drafts: Lesson[];
}

/** Tờ giấy cho ba mẹ: mọi chữ không dành cho bé nằm ở đây. */
function InfoModal({ onClose, mode, noMic, captions, onCaptions, drafts }: InfoModalProps) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // Bàn học phía sau đứng yên: Tab không lọt ra các nút ẩn.
  useEffect(() => {
    const behind = [...(root.current?.parentElement?.children ?? [])].filter((e) => e !== root.current && !e.hasAttribute("inert"));
    for (const e of behind) e.setAttribute("inert", "");
    return () => behind.forEach((e) => e.removeAttribute("inert"));
  }, []);
  // Đổi lựa chọn mic thì mở lại trang: phiên mới được dựng đúng từ đầu.
  const toggleMic = () => {
    setMicAllowed(noMic);
    const url = new URL(window.location.href);
    url.searchParams.delete("typing");
    window.location.assign(url.toString());
  };
  return (
    <div ref={root} className="dk-modal" role="dialog" aria-modal="true" aria-labelledby="dk-info-title" onClick={onClose}>
      <div className="dk-paper" onClick={(e) => e.stopPropagation()}>
        <h2 id="dk-info-title">{PARENTS_LABEL}</h2>
        <p>
          <strong>{TRIAL_NOTICE}.</strong>
        </p>
        {mode === "mock" ? <p className="dk-mock">Đang ở chế độ thử nghiệm: Annie trả lời bằng kịch bản mẫu ngay trên máy.</p> : null}
        {mode === "live" && noMic ? <p>Đang không dùng mic: người dùng thử chạm món trên bàn, câu hỏi bằng chữ được gửi tới Google (Gemini).</p> : null}
        {mode === "live" && !noMic ? <p>Giọng người dùng thử được gửi tới Google (Gemini) để Annie trả lời ngay. ProAnnie không lưu ghi âm hay lời nói.</p> : null}
        {mode === "live" && LISTEN && !noMic ? (
          <p>Trong bài làm cùng Annie, mic chỉ nghe lúc Annie đang chờ người dùng thử. Mỗi câu ngắn được gửi tới Google để hiểu “xong rồi”, “khó quá”, “làm lại”.</p>
        ) : null}
        {mode === "live" ? (
          <p>
            Google xử lý dữ liệu theo <a href={GOOGLE_TERMS} target="_blank" rel="noreferrer">điều khoản riêng của Google</a>.
          </p>
        ) : null}
        <p>Cốc giấy để nói chuyện hoặc xin giúp, chuông để báo làm xong, nhà nhỏ để về bàn. Chạm Annie để ngắt lời.</p>
        {drafts.length ? <p>Bài nháp chưa duyệt: {drafts.map((l) => l.title).join(", ")}.</p> : null}
        <label className="dk-check">
          <input type="checkbox" checked={captions} onChange={onCaptions} />
          Phụ đề lời Annie
        </label>
        <label className="dk-check">
          <input type="checkbox" checked={!noMic} onChange={toggleMic} />
          Dùng mic để người dùng thử nói với Annie
        </label>
        <p className="dk-legal">Theo Luật Bảo vệ dữ liệu cá nhân 91/2025 và Nghị định 356/2025. Muốn rút lại đồng ý: chọn “Xem lại màn hình đồng ý” bên dưới.</p>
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
