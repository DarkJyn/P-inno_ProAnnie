import { useEffect, useState, type CSSProperties } from "react";
import { z } from "zod";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { defineComponent, useIsStreaming, useTriggerAction } from "@openuidev/react-lang";
import { quizResultMessage } from "@proannie/contracts";
import { PictureGlyph, resolvePicture } from "../pictures";
import { C, arr, cat, speak, str, useEnter } from "./shared";
import { ConfettiBurst } from "./v2";
import { playSfx } from "./sfx";

/**
 * SỰ KIỆN onAction CỦA QUIZ (W5 dựa vào hình dạng này):
 *
 * Khi bé chạm một đáp án, Quiz gọi `useTriggerAction()` của react-lang với một action kiểu
 * built-in "continue_conversation" (tương đương bước `@ToAssistant`), nên `<Renderer onAction>` nhận:
 *
 * ```ts
 * {
 *   type: "continue_conversation",              // BuiltinActionType.ContinueConversation
 *   params: { choice: string; correct: boolean | null }, // nhãn bé chọn + đúng/sai (null = câu hỏi mở)
 *   humanFriendlyMessage: string,                // = quizResultMessage(choice, correct), vd "[Bé chọn: 5 — đúng]"
 *                                                //   câu hỏi mở: quizOpenMessage(choice) = "[Bé chọn: Chó]"
 *   formState: Record<string, unknown>,          // trạng thái form của Renderer (thường {})
 *   formName: undefined,
 * }
 * ```
 * Mỗi lựa chọn chỉ phát sự kiện MỘT lần: chọn sai → lựa chọn đó bị gạch (không chạm lại được), bé thử cái khác;
 * sau khi đúng, Quiz khoá lại. Sai từ 2 lần → đáp án đúng nhấp nháy gợi ý.
 * CÂU HỎI MỞ: nếu `answer` (đã chuẩn hoá) không khớp lựa chọn nào → không chấm đúng/sai (tránh quiz
 * không giải được): chạm → đánh dấu trung tính, `correct: null`, tin nhắn không có "đúng/sai"; chọn một lần rồi khoá.
 * Trong lúc `isStreaming` = true, nút bị vô hiệu (đáp án có thể chưa stream xong).
 * Dùng `isQuizAnswerEvent(event)` để nhận diện.
 *
 * BÉ CHƯA BIẾT ĐỌC: mỗi đáp án hiện bằng HÌNH trước (tranh, hoặc số + chấm tròn để đếm), chữ chỉ là
 * dòng nhỏ cho ba mẹ. Nút loa đọc câu hỏi bằng giọng Annie (qua `speak`). Đúng/sai có âm hiệu + chuyển động.
 */
export const QUIZ_ACTION_TYPE = "continue_conversation" as const;

export interface QuizAnswerEvent {
  type: typeof QUIZ_ACTION_TYPE;
  params: { choice: string; correct: boolean | null };
  humanFriendlyMessage: string;
  formState?: Record<string, unknown>;
  formName?: string;
}

export function isQuizAnswerEvent(ev: unknown): ev is QuizAnswerEvent {
  if (!ev || typeof ev !== "object") return false;
  const e = ev as { type?: unknown; params?: { choice?: unknown; correct?: unknown } };
  return (
    e.type === QUIZ_ACTION_TYPE &&
    typeof e.params?.choice === "string" &&
    (typeof e.params?.correct === "boolean" || e.params?.correct === null)
  );
}

/** Tin nhắn cho câu hỏi mở (không chấm): "[Bé chọn: X]". Quiz có chấm dùng `quizResultMessage`. */
export function quizOpenMessage(choice: string): string {
  return `[Bé chọn: ${choice}]`;
}

/** Số lựa chọn tối đa hiển thị. */
export const MAX_QUIZ_CHOICES = 4;
/** Số chấm tối đa vẽ cạnh chữ số (lớn hơn thì chỉ hiện chữ số). */
export const MAX_QUIZ_DOTS = 10;
/** Sai bao nhiêu lần thì gợi ý đáp án đúng. */
export const QUIZ_HINT_AFTER = 2;

/** So khớp đáp án: không phân biệt hoa/thường, khoảng trắng, dấu câu cuối, Unicode NFC. */
export function normalizeAnswer(v: unknown): string {
  return String(v ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?。]+$/u, "");
}

/**
 * Bé nhìn thấy gì trên nút (bé chưa đọc được chữ):
 * - "picture": có tranh (prop picture, hoặc nhãn là tên một tranh đã biết như "Táo").
 * - "number": nhãn là số nguyên nhỏ → chữ số to + chấm tròn để đếm.
 * - "text": còn lại (vd. vần "bà"/"bá" — chính chữ là nội dung cần học).
 */
export type ChoiceFace = { type: "picture"; picture: string } | { type: "number"; n: number } | { type: "text" };

export function choiceFace(c: { label: string; picture?: string }): ChoiceFace {
  if (c.picture && resolvePicture(c.picture)) return { type: "picture", picture: c.picture };
  const t = c.label.trim();
  if (/^\d{1,3}$/.test(t)) return { type: "number", n: Number(t) };
  if (resolvePicture(t)) return { type: "picture", picture: t };
  return { type: "text" };
}

const choiceSchema = z.union([z.string(), z.object({ label: z.string(), picture: z.string().optional() })]);
type Choice = z.infer<typeof choiceSchema>;
type Result = "correct" | "wrong" | "picked" | null;

export function SpeakerIcon() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <path d="M5 12h5l7-6v20l-7-6H5z" fill={C.surface} stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M21 11.5a6 6 0 0 1 0 9M24.5 8a10.5 10.5 0 0 1 0 16" fill="none" stroke={C.ink} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function Dots({ n, picture }: { n: number; picture?: string }) {
  if (n < 1 || n > MAX_QUIZ_DOTS) return null;
  return (
    <span className="ek-choice-dots" aria-hidden="true" data-count={n}>
      {Array.from({ length: n }, (_, i) =>
        picture ? (
          <PictureGlyph key={i} name={picture} size={22} />
        ) : (
          <i key={i} style={{ background: cat(1 + (i % 8)) }} />
        ),
      )}
    </span>
  );
}

function ChoiceButton({
  choice,
  index,
  result,
  hint,
  faded,
  disabled,
  countPicture,
  onPick,
}: {
  choice: { label: string; picture?: string };
  index: number;
  result: Result;
  hint: boolean;
  faded: boolean;
  disabled: boolean;
  countPicture?: string;
  onPick: () => void;
}) {
  const enter = useEnter(index + 1);
  const reduce = useReducedMotion();
  const face = choiceFace(choice);
  const animate = reduce
    ? { opacity: faded ? 0.4 : result === "wrong" ? 0.55 : 1, scale: 1, x: 0, y: 0 }
    : result === "correct"
      ? { opacity: 1, scale: [1, 1.2, 1.08], rotate: [0, -5, 4, 0], x: 0, y: 0 }
      : result === "wrong"
        ? { opacity: 0.55, scale: 0.92, x: [0, -12, 12, -8, 8, -4, 0], y: 0 }
        : result === "picked"
          ? { opacity: 1, scale: 1.06, x: 0, y: 0 }
          : faded
            ? { opacity: 0.35, scale: 0.9, x: 0, y: 0 }
            : hint
              ? { opacity: 1, scale: [1, 1.07, 1], x: 0, y: 0 }
              : { opacity: disabled ? 0.6 : 1, scale: 1, x: 0, y: 0 };
  // Keyframe (≥ 3 giá trị) phải dùng tween — spring chỉ nhận 2 keyframe.
  const transition = reduce
    ? { duration: 0 }
    : result === "correct"
      ? { duration: 0.55, ease: "easeOut" as const }
      : result === "wrong"
        ? { x: { duration: 0.45 }, default: { delay: 0.35, duration: 0.3 } }
        : hint
          ? { scale: { duration: 0.9, repeat: Infinity, ease: "easeInOut" as const } }
          : { type: "spring" as const, stiffness: 420, damping: 16 };
  return (
    <motion.button
      type="button"
      className="ek-tap ek-choice"
      data-ek-choice={choice.label}
      data-face={face.type}
      data-result={result ?? undefined}
      data-hint={hint || undefined}
      aria-label={choice.label + (result === "correct" ? " — đúng" : result === "wrong" ? " — chưa đúng" : result === "picked" ? " — bé đã chọn" : "")}
      disabled={disabled}
      onClick={onPick}
      style={{ "--ek-tile": cat([6, 4, 2, 8][index % 4]) } as CSSProperties}
      {...enter}
      animate={animate}
      transition={transition}
      whileTap={disabled || reduce ? undefined : { scale: 0.92 }}
    >
      {face.type === "picture" ? (
        <span className="ek-choice-pic">
          <PictureGlyph name={face.picture} size={76} />
        </span>
      ) : face.type === "number" ? (
        <span className="ek-choice-num">
          <span className="ek-choice-digit">{face.n}</span>
          <Dots n={face.n} picture={countPicture} />
        </span>
      ) : (
        <span className="ek-choice-word">{choice.label}</span>
      )}
      {face.type !== "text" && !(face.type === "number" && String(face.n) === choice.label.trim()) ? (
        <span className="ek-choice-cap">{choice.label}</span>
      ) : null}
      {result === "correct" ? <ConfettiBurst /> : null}
      <AnimatePresence>
        {result && (
          <motion.span
            className="ek-result-icon"
            data-kind={result}
            initial={reduce ? false : { scale: 0, rotate: -40 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 16, delay: result === "wrong" && !reduce ? 0.25 : 0 }}
            aria-hidden="true"
          >
            <PictureGlyph name={result === "correct" ? "check" : result === "picked" ? "hand" : "cross"} size={44} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/** Pháo giấy lớn phủ cả khung câu đố khi bé trả lời đúng. */
const BIG_CONFETTI = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2;
  const r = 140 + ((i * 37) % 90);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7 - 30, rot: ((i * 71) % 360) - 180, c: 1 + (i % 8), star: i % 4 === 0, d: (i % 5) * 0.03 };
});

function Celebrate() {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="ek-quiz-yay"
      data-ek-solved=""
      aria-hidden="true"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {!reduce && (
        <span className="ek-quiz-yay-burst">
          {BIG_CONFETTI.map((p, i) => (
            <motion.span
              key={i}
              initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
              animate={{ x: p.x, y: [0, p.y, p.y + 70], scale: 1, opacity: [1, 1, 0], rotate: p.rot }}
              transition={{ duration: 1.6, ease: "easeOut", delay: p.d }}
              style={{
                position: "absolute",
                width: p.star ? 26 : 12,
                height: p.star ? 26 : 16,
                marginLeft: p.star ? -13 : -6,
                marginTop: p.star ? -13 : -8,
                borderRadius: p.star ? 0 : 4,
                background: p.star ? undefined : cat(p.c),
                border: p.star ? undefined : `2px solid ${C.ink}`,
              }}
            >
              {p.star ? <PictureGlyph name="star" size={26} /> : null}
            </motion.span>
          ))}
        </span>
      )}
      <motion.span
        className="ek-quiz-yay-badge"
        initial={reduce ? false : { scale: 0, rotate: -12, y: 20 }}
        animate={{ scale: 1, rotate: -3, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 12, delay: 0.15 }}
      >
        <PictureGlyph name="star" size={44} />
        <span>Giỏi quá!</span>
        <PictureGlyph name="star" size={44} />
      </motion.span>
    </motion.div>
  );
}

/** Gợi ý nhẹ sau khi chọn sai: bàn tay chỉ + "thử lại" (Annie nói bằng giọng; chữ cho ba mẹ). */
function TryAgain({ tick }: { tick: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      data-tick={tick}
      className="ek-quiz-again"
      aria-hidden="true"
      initial={reduce ? false : { opacity: 0, y: 10, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 18, delay: reduce ? 0 : 0.3 }}
    >
      <motion.span animate={reduce ? undefined : { rotate: [0, -14, 10, -6, 0] }} transition={{ duration: 0.9, delay: 0.6 }}>
        <PictureGlyph name="hand" size={36} />
      </motion.span>
      <span>Thử lại nhé!</span>
    </motion.div>
  );
}

export const Quiz = defineComponent({
  name: "Quiz",
  description:
    'A small end-of-turn question with 2-4 big answer buttons (extra choices are dropped). The child is 5-8 and may NOT read yet: every non-number choice MUST be {label, picture} with a picture key; number answers can be plain "5" (drawn as a big digit plus counting dots). answer must equal one choice label exactly (otherwise the quiz is treated as an open question and not graded). kind: "choose" (pick one), "count" (choices are numbers), "order" (each choice is a sequence like "Hạt → Mầm → Cây"), "match" (pick the matching thing). Put it LAST in the Scene.',
  props: z.object({
    question: z.string().describe("Short question in Vietnamese, max 10 words (Annie reads it aloud)"),
    choices: z.array(choiceSchema).describe('2-4 choices: {label, picture} (preferred) or "number"'),
    answer: z.string().describe("Exactly the label of the correct choice"),
    kind: z.enum(["choose", "count", "order", "match"]).optional(),
    picture: z.string().optional().describe("Picture key shown with the question; for count quizzes also used as the counting dots"),
  }),
  component: ({ props }) => {
    const trigger = useTriggerAction();
    const streaming = useIsStreaming();
    const reduce = useReducedMotion();
    const [picked, setPicked] = useState<{ index: number; correct: boolean | null }[]>([]);
    const choices = arr<Choice>(props.choices)
      .map((c) => (typeof c === "string" ? { label: c } : { label: str(c?.label), picture: c?.picture ? str(c.picture) : undefined }))
      .filter((c) => c.label !== "")
      .slice(0, MAX_QUIZ_CHOICES);
    const answer = normalizeAnswer(props.answer);
    // Đáp án không khớp lựa chọn nào → câu hỏi mở (không chấm), để quiz không bị "kẹt".
    const open = !choices.some((c) => normalizeAnswer(c.label) === answer);
    const solved = picked.some((p) => p.correct !== false);
    const wrongCount = picked.filter((p) => p.correct === false).length;
    const question = str(props.question);
    const qPicture = props.picture ? str(props.picture) : undefined;
    const enter = useEnter(0);

    // Bé chọn đúng → khung câu đố nảy lên một nhịp.
    const [bump, setBump] = useState(0);
    useEffect(() => {
      if (solved && !open) setBump((b) => b + 1);
    }, [solved, open]);

    const pick = (i: number) => {
      if (solved || streaming) return;
      if (picked.some((p) => p.index === i)) return; // đã chọn (sai) rồi → không phát lặp
      const choice = choices[i]?.label ?? "";
      const correct = open ? null : normalizeAnswer(choice) === answer;
      playSfx(correct === false ? "wrong" : correct ? "correct" : "tap");
      setPicked((p) => [...p, { index: i, correct }]);
      void trigger(correct === null ? quizOpenMessage(choice) : quizResultMessage(choice, correct), undefined, {
        type: QUIZ_ACTION_TYPE,
        params: { choice, correct },
      });
    };

    const last = picked[picked.length - 1];
    const state = solved ? (open ? "picked" : "solved") : wrongCount > 0 ? "retry" : "ask";
    return (
      <motion.section
        className="ek-panel ek-quiz"
        data-ek="quiz"
        data-state={state}
        aria-label={question || undefined}
        animate={bump && !reduce ? { scale: [1, 1.03, 1] } : undefined}
        transition={{ duration: 0.45 }}
      >
        <motion.div {...enter} className="ek-quiz-head">
          <button
            type="button"
            className="ek-tap ek-quiz-say"
            aria-label="Nghe câu hỏi"
            onClick={() => {
              playSfx("tap");
              speak(question, "label");
            }}
          >
            <SpeakerIcon />
          </button>
          {qPicture ? (
            <span className="ek-quiz-pic" aria-hidden="true">
              <PictureGlyph name={qPicture} size={52} />
            </span>
          ) : null}
          {/* Ô phản hồi thay cho dòng câu hỏi (không thêm chiều cao): hỏi → thử lại → giỏi quá */}
          <span className="ek-quiz-slot">
            <AnimatePresence mode="wait" initial={false}>
              {solved && !open ? (
                <Celebrate key="yay" />
              ) : !solved && wrongCount > 0 ? (
                <TryAgain key={`again-${wrongCount}`} tick={wrongCount} />
              ) : (
                <motion.p key="q" className="ek-quiz-q" exit={reduce ? undefined : { opacity: 0, y: -8 }} transition={{ duration: 0.15 }}>
                  {question}
                </motion.p>
              )}
            </AnimatePresence>
          </span>
        </motion.div>
        <div className="ek-quiz-choices" role="group" aria-label={question} data-n={choices.length}>
          {choices.map((c, i) => {
            const r = picked.filter((p) => p.index === i).pop();
            const result: Result = r ? (r.correct === null ? "picked" : r.correct ? "correct" : "wrong") : null;
            const isAnswer = !open && normalizeAnswer(c.label) === answer;
            return (
              <ChoiceButton
                key={`${i}-${c.label}`}
                choice={c}
                index={i}
                result={result}
                hint={!solved && isAnswer && wrongCount >= QUIZ_HINT_AFTER}
                faded={solved && result == null}
                disabled={streaming || solved || result === "wrong"}
                countPicture={props.kind === "count" ? qPicture : undefined}
                onPick={() => pick(i)}
              />
            );
          })}
        </div>
        <div aria-live="polite" className="ek-sr">
          {last ? (last.correct === null ? "Bé đã chọn" : last.correct ? "Đúng rồi!" : "Chưa đúng, thử lại nhé") : ""}
        </div>
      </motion.section>
    );
  },
});
