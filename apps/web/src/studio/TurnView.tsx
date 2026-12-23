"use client";
/** Một lượt hỏi–đáp: bong bóng câu hỏi, lời Annie (stream), tiến trình pipeline, hình OpenUI sống và phản hồi câu đố. */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { AnnieAvatar, FocusStepProvider, KIND_TO_COMPONENT, PictureGlyph, PlanProvider, edukitLibrary, isQuizAnswerEvent, type AnnieState } from "@proannie/edukit";
import { quizReply } from "@/voice/mockScript";
import { SIcon } from "./StudioIcons";
import { mainComponent, parseReply, type ParseSummary } from "./analyze";
import { speakLine, stopSpeaking } from "./speech";
import type { QuizTap, Turn } from "./useStudio";

const AGE_LABEL = { "4-5": "Mầm non", "5-6": "Mẫu giáo", lop1: "Lớp 1", lop2: "Lớp 2" } as const;
const STEP_COLORS = 8;

function annieState(turn: Turn, happy: boolean, talking: boolean): AnnieState {
  if (happy) return "happy";
  if (talking) return "speaking";
  switch (turn.stage) {
    case "thinking":
    case "drawing":
      return "thinking";
    case "writing":
      return "speaking";
    default:
      return "idle";
  }
}

function reactionText(tap: QuizTap): string {
  return tap.correct === null ? `Cảm ơn bé đã chọn “${tap.choice}”!` : quizReply(tap.choice, tap.correct);
}

const STEP_LINE = /^\s*(\d+)[.)]\s+/;

type NodeState = "wait" | "active" | "done" | "skip";

const ms = (n: number | undefined) => (n === undefined ? "" : n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${n} ms`);

/** 3 chặng của pipeline: Annie viết → kế hoạch hình (JSON) → vẽ bằng OpenUI Lang. */
function Pipeline({ turn }: { turn: Turn }) {
  const { t, plan, stage } = turn;
  const failed = stage === "error";
  const noPicture = plan === null;
  const nodes: { label: string; state: NodeState; time: string }[] = [
    {
      label: "Annie viết lời giải",
      state: t.planAt !== undefined || stage === "done" ? "done" : failed ? "wait" : "active",
      time: ms(t.textAt),
    },
    {
      label: noPicture ? "Không cần hình" : "Lập kế hoạch hình",
      state: t.planAt !== undefined ? "done" : t.textAt !== undefined && !failed ? "active" : "wait",
      time: ms(t.planAt),
    },
    {
      label: "Vẽ bằng OpenUI Lang",
      state: noPicture ? "skip" : stage === "done" ? "done" : plan && !failed ? "active" : "wait",
      time: stage === "done" ? ms(t.doneAt) : ms(t.uiAt),
    },
  ];
  return (
    <ol className="st-pipe" aria-label="Tiến trình trả lời">
      {nodes.map((n) => (
        <li key={n.label} data-state={n.state}>
          <span className="st-pipe-dot" aria-hidden="true">
            {n.state === "done" ? <SIcon name="check" size={12} /> : null}
          </span>
          <span className="st-pipe-label">{n.label}</span>
          {n.time && n.state !== "skip" ? <span className="st-pipe-time">{n.time}</span> : null}
        </li>
      ))}
    </ol>
  );
}

function ReplyText({ reply, streaming, focus, onFocus }: { reply: string; streaming: boolean; focus: number | null; onFocus: (n: number) => void }) {
  const blocks = parseReply(reply);
  let stepNo = 0;
  return (
    <div className="st-reply" aria-live="polite" aria-busy={streaming}>
      {blocks.map((b, i) => {
        const last = i === blocks.length - 1;
        if (b.type === "p") {
          return (
            <p key={i} className={i === 0 ? "st-lead" : undefined}>
              {b.text}
              {streaming && last ? <span className="st-caret st-caret--text" aria-hidden="true" /> : null}
            </p>
          );
        }
        return (
          <ol key={i} className="st-steps">
            {b.items.map((text, j) => {
              const n = ++stepNo;
              return (
                <li key={j}>
                  <button type="button" className="st-step" aria-pressed={focus === n} data-c={((n - 1) % STEP_COLORS) + 1} onClick={() => onFocus(n)}>
                    <span className="st-step-no">{n}</span>
                    <span>
                      {text}
                      {streaming && last && j === b.items.length - 1 ? <span className="st-caret st-caret--text" aria-hidden="true" /> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        );
      })}
    </div>
  );
}

function summarize(r: { root: unknown; rootExpression?: unknown; meta: { incomplete: boolean; unresolved: string[]; statementCount: number; errors: { severity?: string }[] } } | null): ParseSummary | null {
  if (!r) return null;
  return {
    errors: r.meta.errors.filter((e) => e.severity !== "warning").length,
    unresolved: r.meta.unresolved.length,
    incomplete: r.meta.incomplete,
    hasRoot: !!r.root || !!r.rootExpression,
    statements: r.meta.statementCount,
  };
}

export interface TurnViewProps {
  turn: Turn;
  selected: boolean;
  /** Lượt mới nhất: chỉ lượt này tự đọc to khi bật giọng. */
  latest: boolean;
  /** Bật giọng Annie đọc to (giọng trình duyệt vi-VN, xem speech.ts). */
  voice: boolean;
  onInspect: (id: number) => void;
  onQuiz: (id: number, tap: QuizTap) => void;
  onParse: (id: number, summary: ParseSummary | null) => void;
  onMeasure: (id: number, bytes: number) => void;
}

export const TurnView = memo(function TurnView({ turn, selected, latest, voice, onInspect, onQuiz, onParse, onMeasure }: TurnViewProps) {
  const { id, plan, stage } = turn;
  const [focus, setFocus] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const steps = plan?.steps ?? [];
  const drawing = stage === "drawing" || stage === "writing" || stage === "thinking";
  const last = turn.quiz[turn.quiz.length - 1];
  const happy = last?.correct === true;

  // Giọng Annie: đọc từng dòng ngay khi dòng đó đủ (không chờ cả câu trả lời), bước nào đang đọc thì sáng bước đó trên hình.
  const [talking, setTalking] = useState(0);
  const spoken = useRef(0);
  const quizSeen = useRef(0);
  const sawStep = useRef(false);

  const speakText = useCallback((line: string) => {
    const n = STEP_LINE.exec(line)?.[1];
    const ok = speakLine(line, {
      onStart: () => {
        if (n !== undefined) {
          sawStep.current = true;
          setPlaying(false);
          setFocus(Number(n));
        } else if (sawStep.current) {
          setFocus(null); // câu hỏi cuối: bỏ sáng bước
        }
      },
      onEnd: () => setTalking((c) => Math.max(0, c - 1)),
    });
    if (ok) setTalking((c) => c + 1);
  }, []);

  useEffect(() => {
    if (stage === "error") return;
    const lines = turn.reply.split("\n").map((l) => l.trim()).filter(Boolean);
    const finished = stage !== "writing" && stage !== "thinking";
    const complete = finished || turn.reply.endsWith("\n") ? lines.length : Math.max(0, lines.length - 1);
    if (!voice || !latest) {
      spoken.current = complete; // tắt giọng: bỏ qua những dòng đã có, bật lại không đọc dồn
      return;
    }
    while (spoken.current < complete) speakText(lines[spoken.current++]!);
  }, [voice, latest, stage, turn.reply, speakText]);

  useEffect(() => {
    if (turn.quiz.length <= quizSeen.current) return;
    quizSeen.current = turn.quiz.length;
    const tap = turn.quiz[turn.quiz.length - 1]!;
    if (voice && latest) {
      stopSpeaking();
      speakText(reactionText(tap));
    }
  }, [turn.quiz, voice, latest, speakText]);

  const replay = () => {
    stopSpeaking();
    sawStep.current = false;
    setPlaying(false);
    setFocus(null);
    for (const line of turn.reply.split("\n").map((l) => l.trim()).filter(Boolean)) speakText(line);
  };

  // Tự chạy từng bước: mỗi 2,2 s sáng bước kế, hết bước thì dừng và tắt focus.
  useEffect(() => {
    if (!playing) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setInterval(() => {
      setFocus((f) => {
        const next = (f ?? 0) + 1;
        if (next > steps.length) {
          setPlaying(false);
          return null;
        }
        return next;
      });
    }, reduce ? 3200 : 2200);
    return () => window.clearInterval(timer);
  }, [playing, steps.length]);

  const toggleFocus = (n: number) => {
    setPlaying(false);
    setFocus((f) => (f === n ? null : n));
  };
  const togglePlay = () => {
    if (playing) return setPlaying(false);
    setFocus(null);
    setPlaying(true);
  };
  const stepBy = (d: number) => {
    setPlaying(false);
    setFocus((f) => Math.min(steps.length, Math.max(1, (f ?? (d > 0 ? 0 : steps.length + 1)) + d)));
  };

  // Đo kích thước HTML của hình vừa vẽ xong (chứng minh: mã ngắn, giao diện lớn).
  useEffect(() => {
    if (stage !== "done" || !stageRef.current) return;
    const bytes = stageRef.current.innerHTML.length;
    if (bytes > 0) onMeasure(id, bytes);
  }, [stage, id, onMeasure]);

  const parseCb = useCallback((r: Parameters<typeof summarize>[0]) => onParse(id, summarize(r)), [id, onParse]);
  const onAction = useCallback(
    (ev: unknown) => {
      if (isQuizAnswerEvent(ev)) onQuiz(id, { choice: ev.params.choice, correct: ev.params.correct });
    },
    [id, onQuiz],
  );

  const failed = stage === "error";

  return (
    <article className="st-turn" data-selected={selected || undefined} aria-label={`Lượt hỏi: ${turn.question}`}>
      <div className="st-user">
        <div className="st-user-bubble">{turn.question}</div>
        <span className="st-age">{AGE_LABEL[turn.ageBand]}</span>
      </div>

      <div className="st-annie">
        <div className="st-annie-avatar">
          <AnnieAvatar state={annieState(turn, happy, talking > 0)} size={56} />
        </div>
        <div className="st-annie-card">
          <Pipeline turn={turn} />

          {turn.reply ? <ReplyText reply={turn.reply} streaming={stage === "writing"} focus={focus} onFocus={toggleFocus} /> : null}
          {stage === "done" && turn.reply ? (
            <button type="button" className="st-link" onClick={talking > 0 ? stopSpeaking : replay} aria-pressed={talking > 0}>
              <SIcon name={talking > 0 ? "volume-off" : "volume"} size={16} />
              {talking > 0 ? "Dừng đọc" : "Nghe Annie đọc lại"}
            </button>
          ) : null}
          {stage === "thinking" ? (
            <p className="st-thinking" role="status">
              <span className="st-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Annie đang nghĩ…
            </p>
          ) : null}

          {plan ? (
            <section className="st-visual" aria-label={`Hình minh họa: ${plan.topic}`}>
              <header className="st-visual-head">
                <span className="st-visual-icon">
                  <PictureGlyph name={KIND_PICTURE[plan.kind]} size={34} />
                </span>
                <div>
                  <h3>{plan.topic}</h3>
                  <p>
                    <code>{plan.kind}</code> → <code>{mainComponent(turn.program) ?? KIND_TO_COMPONENT[plan.kind]}</code>
                  </p>
                </div>
                <button type="button" className="st-chip-btn" onClick={() => onInspect(id)} aria-pressed={selected}>
                  <SIcon name="code" size={16} />
                  Xem mã
                </button>
              </header>

              <div className="st-visual-stage" ref={stageRef} aria-busy={drawing} data-streaming={stage === "drawing" || undefined}>
                {turn.program ? (
                  <PlanProvider plan={plan}>
                    <FocusStepProvider step={focus}>
                      <Renderer key={id} response={turn.program} library={edukitLibrary} isStreaming={stage === "drawing"} onAction={onAction} onParseResult={parseCb} />
                    </FocusStepProvider>
                  </PlanProvider>
                ) : (
                  <div className="st-skeleton" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                )}
              </div>

              {steps.length > 1 && stage === "done" ? (
                <div className="st-stepper" role="group" aria-label="Chạy từng bước trên hình">
                  <button type="button" className="st-icon-btn" onClick={() => stepBy(-1)} aria-label="Bước trước" disabled={focus === 1}>
                    <SIcon name="prev" />
                  </button>
                  <button type="button" className="st-play" onClick={togglePlay} aria-pressed={playing}>
                    <SIcon name={playing ? "pause" : "play"} size={18} />
                    {playing ? "Tạm dừng" : "Chạy từng bước"}
                  </button>
                  <button type="button" className="st-icon-btn" onClick={() => stepBy(1)} aria-label="Bước sau" disabled={focus === steps.length}>
                    <SIcon name="next" />
                  </button>
                  <span className="st-stepper-dots" aria-hidden="true">
                    {steps.map((_, i) => (
                      <i key={i} data-on={focus === i + 1 || undefined} data-c={(i % STEP_COLORS) + 1} />
                    ))}
                  </span>
                </div>
              ) : null}
            </section>
          ) : null}

          {last ? (
            <p className="st-react" data-correct={last.correct === true || undefined} role="status">
              <SIcon name={last.correct === false ? "x" : "check"} size={18} />
              {reactionText(last)}
            </p>
          ) : null}

          {failed ? (
            <p className="st-error" role="alert">
              <SIcon name="wifi-off" size={18} />
              {turn.error === "Đã dừng" ? "Đã dừng. Bé hỏi lại nhé!" : `Chưa xong được: ${turn.error ?? "lỗi không rõ"}`}
            </p>
          ) : null}

        </div>
      </div>
    </article>
  );
});

/** Tranh đại diện cho từng dạng hình (khoá trong thư viện EduKit). */
const KIND_PICTURE: Record<NonNullable<Turn["plan"]>["kind"], string> = {
  counting: "apple",
  number_line: "frog",
  part_whole: "candy",
  equal_groups: "orange",
  fraction: "cake",
  clock: "clock",
  shapes: "triangle",
  process_steps: "sprout",
  cycle: "rain",
  labeled_scene: "tree",
  compare: "stone",
  phonics: "book",
  sorting: "backpack",
  measure: "ruler",
  pictograph: "apple",
  food_chain: "grass",
  timeline: "baby",
};
