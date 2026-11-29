import { useState } from "react";
import { z } from "zod";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { defineComponent, useIsStreaming, useTriggerAction } from "@openuidev/react-lang";
import { quizResultMessage } from "@proannie/contracts";
import { PictureGlyph } from "../pictures";
import { C, Label, Panel, arr, str, useEnter } from "./shared";
import { ConfettiBurst } from "./v2";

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
 * Mỗi lần chạm đều phát một sự kiện (bé có thể thử lại sau khi sai); sau khi đúng, Quiz khoá lại.
 * CÂU HỎI MỞ: nếu `answer` (đã chuẩn hoá) không khớp lựa chọn nào → không chấm đúng/sai (tránh quiz
 * không giải được): chạm → đánh dấu trung tính, `correct: null`, tin nhắn không có "đúng/sai"; chọn một lần rồi khoá.
 * Trong lúc `isStreaming` = true, nút bị vô hiệu (đáp án có thể chưa stream xong).
 * Dùng `isQuizAnswerEvent(event)` để nhận diện.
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

/** So khớp đáp án: không phân biệt hoa/thường, khoảng trắng, dấu câu cuối, Unicode NFC. */
export function normalizeAnswer(v: unknown): string {
  return String(v ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?。]+$/u, "");
}

const choiceSchema = z.union([z.string(), z.object({ label: z.string(), picture: z.string().optional() })]);
type Choice = z.infer<typeof choiceSchema>;

function ChoiceButton({
  choice,
  index,
  result,
  disabled,
  onPick,
}: {
  choice: { label: string; picture?: string };
  index: number;
  result: "correct" | "wrong" | "picked" | null;
  disabled: boolean;
  onPick: () => void;
}) {
  const enter = useEnter(index + 1);
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      className={`ek-tap ek-choice${result === "wrong" && !reduce ? " ek-shake" : ""}`}
      data-ek-choice={choice.label}
      data-result={result ?? undefined}
      aria-label={choice.label + (result === "correct" ? " — đúng" : result === "wrong" ? " — chưa đúng" : result === "picked" ? " — bé đã chọn" : "")}
      disabled={disabled}
      onClick={onPick}
      {...enter}
      animate={{ opacity: disabled && result == null ? 0.55 : 1, scale: (result === "correct" || result === "picked") && !reduce ? 1.06 : 1, y: 0 }}
      whileTap={disabled || reduce ? undefined : { scale: 0.94 }}
    >
      {choice.picture ? (
        <span className="ek-choice-pic">
          <PictureGlyph name={choice.picture} size={68} />
        </span>
      ) : null}
      {result === "correct" ? <ConfettiBurst /> : null}
      <span>{choice.label}</span>
      <AnimatePresence>
        {result && (
          <motion.span
            className="ek-result-icon"
            initial={reduce ? false : { scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 18 }}
            aria-hidden="true"
          >
            <PictureGlyph name={result === "correct" ? "check" : result === "picked" ? "hand" : "cross"} size={40} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export const Quiz = defineComponent({
  name: "Quiz",
  description:
    'A small end-of-turn question with 2-4 big answer buttons (extra choices are dropped). answer must equal one choice label exactly (otherwise the quiz is treated as an open question and not graded). kind: "choose" (pick one), "count" (choices are numbers), "order" (each choice is a sequence like "Hạt → Mầm → Cây"), "match" (pick the matching thing). Put it LAST in the Scene.',
  props: z.object({
    question: z.string().describe("Short question in Vietnamese, max 10 words"),
    choices: z.array(choiceSchema).describe('2-4 choices: "text" or {label, picture}'),
    answer: z.string().describe("Exactly the label of the correct choice"),
    kind: z.enum(["choose", "count", "order", "match"]).optional(),
    picture: z.string().optional().describe("Optional picture key shown with the question"),
  }),
  component: ({ props }) => {
    const trigger = useTriggerAction();
    const streaming = useIsStreaming();
    const [picked, setPicked] = useState<{ index: number; correct: boolean | null }[]>([]);
    const choices = arr<Choice>(props.choices)
      .map((c) => (typeof c === "string" ? { label: c } : { label: str(c?.label), picture: c?.picture ? str(c.picture) : undefined }))
      .filter((c) => c.label !== "")
      .slice(0, MAX_QUIZ_CHOICES);
    const answer = normalizeAnswer(props.answer);
    // Đáp án không khớp lựa chọn nào → câu hỏi mở (không chấm), để quiz không bị "kẹt".
    const open = !choices.some((c) => normalizeAnswer(c.label) === answer);
    const solved = picked.some((p) => p.correct !== false);
    const enter = useEnter(0);

    const pick = (i: number) => {
      if (solved || streaming) return;
      const choice = choices[i]?.label ?? "";
      const correct = open ? null : normalizeAnswer(choice) === answer;
      setPicked((p) => [...p, { index: i, correct }]);
      void trigger(correct === null ? quizOpenMessage(choice) : quizResultMessage(choice, correct), undefined, {
        type: QUIZ_ACTION_TYPE,
        params: { choice, correct },
      });
    };

    const last = picked[picked.length - 1];
    return (
      <Panel kind="quiz" style={{ background: `color-mix(in srgb, ${C.secondary} 24%, ${C.surface})` }}>
        <motion.div {...enter} className="ek-row" style={{ gap: 12 }}>
          <span className="ek-scene-icon" style={{ width: 64, height: 64 }}>
            <PictureGlyph name={props.picture ? str(props.picture) : "unknown"} size={48} />
          </span>
          <Label size="lg">{str(props.question)}</Label>
        </motion.div>
        <div className="ek-quiz-choices" role="group" aria-label={str(props.question)}>
          {choices.map((c, i) => {
            const r = picked.filter((p) => p.index === i).pop();
            return (
              <ChoiceButton
                key={`${i}-${c.label}`}
                choice={c}
                index={i}
                result={r ? (r.correct === null ? "picked" : r.correct ? "correct" : "wrong") : null}
                disabled={streaming || (solved && !(r && r.correct !== false))}
                onPick={() => pick(i)}
              />
            );
          })}
        </div>
        <div aria-live="polite" className="ek-sr">
          {last ? (last.correct === null ? "Bé đã chọn" : last.correct ? "Đúng rồi!" : "Chưa đúng, thử lại nhé") : ""}
        </div>
        <AnimatePresence>
          {solved && !open && (
            <motion.div
              key="yay"
              data-ek-solved=""
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 14 }}
              className="ek-row"
              aria-hidden="true"
            >
              <PictureGlyph name="star" size={48} />
              <PictureGlyph name="sparkle" size={48} />
              <PictureGlyph name="star" size={48} />
            </motion.div>
          )}
        </AnimatePresence>
      </Panel>
    );
  },
});
