import { useContext, useState } from "react";
import { z } from "zod";
import { useReducedMotion } from "motion/react";
import { defineComponent, useIsStreaming, useTriggerAction } from "@openuidev/react-lang";
import { quizResultMessage } from "@proannie/contracts";
import { useFocusStep } from "../focus";
import { usePlanInfo } from "../plan";
import { PictureGlyph } from "../pictures";
import { DIORAMA_TARGETS, resolvePlace, resolveTarget } from "../diorama/vocab";
import { expandQuiz, expandSteps } from "../diorama/compact";
import { quizOptions, sceneAt } from "../diorama/state";
import { useDioramaStep } from "../diorama/useDioramaStep";
import { DioramaCanvas, DioramaLoadContext } from "../diorama/DioramaCanvas";
import { Panel, cat, speak, str, type PictureItem } from "./shared";
import { ProcessStepsView } from "./ProcessSteps";
import { CycleView } from "./Cycle";
import { QUIZ_ACTION_TYPE, SpeakerIcon } from "./Quiz";
import { ConfettiBurst } from "./v2";
import { playSfx } from "./sfx";

export const MAX_DIORAMA_STEPS = 6;

export type { DioramaCanvasProps } from "../diorama/DioramaCanvas";

const dioramaStep = z.union([
  z.array(z.string()),
  z.string(),
  z.object({ label: z.string().optional(), picture: z.string().optional(), fx: z.array(z.string()).optional() }),
]);

/**
 * Hàng thẻ bước nằm đè ở mép dưới sa bàn 3D. Bé 5–8 tuổi chưa đọc tốt và lời đã do Annie nói,
 * nên thẻ chỉ có số + hình; nhãn chữ nằm trong aria-label / title (canvas thì aria-hidden).
 */
export function DioramaSteps({ steps, step, onPick }: { steps: PictureItem[]; step: number; onPick(step: number): void }) {
  return (
    <ol className="ek-dio-steps">
      {steps.map((s, i) => {
        const active = step === i + 1;
        return (
          <li key={i}>
            <button
              type="button"
              className="ek-tap ek-dio-chip"
              data-step={i + 1}
              aria-current={active ? "step" : undefined}
              aria-label={`Bước ${i + 1}: ${str(s?.label)}`}
              title={str(s?.label)}
              style={{ ["--ek-tile" as string]: cat(i + 1) }}
              onClick={() => onPick(i + 1)}
            >
              <span className="ek-dio-num" aria-hidden="true">
                {i + 1}
              </span>
              <PictureGlyph name={s?.picture} size={34} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

type Picked = { target: string; correct: boolean };

/**
 * Câu đố "chạm vào vật trong cảnh". Câu hỏi không hiện chữ: Annie đọc, nút loa để nghe lại.
 * - Bản 3D (`hidden`): bé chạm thẳng vào vật trong sa bàn; các nút ở đây ẩn khỏi mắt, dành cho bàn phím / trình đọc màn hình.
 * - Bản 2D (không có WebGL): các vật hiện thành thẻ hình, không chữ.
 */
function DioramaQuiz({
  hidden,
  locked,
  question,
  options,
  picked,
  onPick,
}: {
  hidden: boolean;
  /** Hình còn đang stream: chưa cho chạm (giống Quiz). */
  locked: boolean;
  question: string;
  options: string[];
  picked: Picked[];
  onPick(target: string): void;
}) {
  return (
    <div className="ek-dio-quiz" data-picks={hidden ? "hidden" : "cards"} role="group" aria-label={question || undefined}>
      {question ? (
      <button
        type="button"
        className="ek-tap ek-quiz-say ek-dio-say"
        aria-label="Nghe câu hỏi"
        onClick={() => {
          playSfx("tap");
          speak(question, "label");
        }}
      >
        <SpeakerIcon />
      </button>
      ) : null}
      <div className={hidden ? "ek-sr" : "ek-dio-picks"}>
        {options.map((t) => {
          const p = picked.find((x) => x.target === t);
          return (
            <button
              key={t}
              type="button"
              className={hidden ? "ek-dio-pick" : "ek-tap ek-dio-pick"}
              aria-label={DIORAMA_TARGETS[t]!.label}
              data-result={p ? (p.correct ? "correct" : "wrong") : undefined}
              disabled={locked}
              onClick={() => onPick(t)}
            >
              {hidden ? null : <PictureGlyph name={DIORAMA_TARGETS[t]!.picture} size={60} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const Diorama = defineComponent({
  name: "Diorama",
  description:
    "A small animated 3D diorama that ACTS OUT a natural phenomenon step by step. You write only keys: step labels and the quiz question come from the plan. See the Diorama rules for the keys.",
  props: z.object({
    place: z.string().describe("Place key"),
    steps: z
      .array(dioramaStep)
      .describe('One entry per plan step, in order. Each entry is a list of effect keys, e.g. ["cloud_dark", "rain"], or a picture key such as "frog" when no effect fits'),
    loop: z.boolean().optional().describe("true for kind cycle"),
    quiz: z
      .union([z.string(), z.object({ question: z.string().optional(), answer: z.string() })])
      .optional()
      .describe('Key of the thing the child must TAP to answer plan.quiz, e.g. "cloud"'),
    things: z
      .array(z.union([z.string(), z.object({ picture: z.string(), label: z.string().optional() })]))
      .optional()
      .describe("Up to 4 extra picture keys standing on the ground; usually omitted"),
    title: z.string().optional(),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const trigger = useTriggerAction();
    const streaming = useIsStreaming();
    const info = usePlanInfo();
    const steps = expandSteps(props.steps, info.steps).slice(0, MAX_DIORAMA_STEPS);
    const place = resolvePlace(props.place);
    const loop = !!props.loop;
    const load = useContext(DioramaLoadContext);
    const reduce = !!useReducedMotion();
    // "2d" cho tới khi engine báo sẵn sàng; engine hỏng thì ở lại 2D cho hết lần hiển thị này.
    const [mode, setMode] = useState<"2d" | "3d">("2d");
    const [failed, setFailed] = useState(false);
    // Tự diễn ngay từ lúc engine còn đang nạp (không chờ mode = "3d"): state đầu tiên engine nhận phải là bước 1,
    // nếu không sa bàn sẽ mở màn bằng cảnh cuối (mưa) rồi mới lùi về nắng.
    const { step, replay } = useDioramaStep({ count: steps.length, focus, loop, enabled: !failed && !reduce });
    const state = sceneAt(place, steps, step, props.things);

    // ----- câu đố chạm vào vật -----
    const quiz = expandQuiz(props.quiz, info.question);
    const answer = resolveTarget(quiz?.answer, place);
    const question = quiz?.question ?? "";
    const [picked, setPicked] = useState<Picked[]>([]);
    const [feedback, setFeedback] = useState<{ target: string; ok: boolean; n: number } | null>(null);
    const solved = picked.some((p) => p.correct);
    // Bản 2D hỏi trên cảnh đã diễn xong (mọi vật đều có mặt); bản 3D chỉ hỏi được những vật đang thấy.
    const cards = answer ? quizOptions(sceneAt(place, steps, steps.length), answer) : [];
    const inScene = answer ? quizOptions(state, answer) : [];
    const hasQuiz = cards.length > 0;
    const tappable = solved || streaming ? [] : inScene.filter((t) => !picked.some((p) => p.target === t));

    const pick = (target: string) => {
      if (!answer || solved || streaming || picked.some((p) => p.target === target)) return;
      const correct = target === answer;
      const choice = DIORAMA_TARGETS[target]!.label;
      playSfx(correct ? "correct" : "wrong");
      setPicked((p) => [...p, { target, correct }]);
      setFeedback((f) => ({ target, ok: correct, n: (f?.n ?? 0) + 1 }));
      // Cùng dạng sự kiện với component Quiz để app báo cho Annie theo đúng luồng cũ.
      void trigger(quizResultMessage(choice, correct), undefined, { type: QUIZ_ACTION_TYPE, params: { choice, correct } });
    };

    return (
      <Panel kind="diorama" label={str(props.title)}>
        <div
          className="ek-dio"
          data-mode={mode}
          data-place={place}
          data-loop={loop ? "" : undefined}
          data-quiz={hasQuiz ? (solved ? "solved" : "ask") : undefined}
        >
          {failed ? null : (
            <div className="ek-dio-frame">
              <DioramaCanvas
                state={state}
                still={reduce}
                load={load}
                quizTargets={mode === "3d" && tappable.length ? tappable : null}
                onPick={pick}
                feedback={feedback}
                onReady={() => setMode("3d")}
                onSleep={() => setMode("2d")}
                onFail={() => {
                  setFailed(true);
                  setMode("2d");
                }}
              />
              {mode === "3d" ? <DioramaSteps steps={steps} step={step} onPick={replay} /> : null}
              {mode === "3d" && hasQuiz ? <DioramaQuiz hidden locked={streaming} question={question} options={inScene} picked={picked} onPick={pick} /> : null}
              {mode === "3d" && solved ? <ConfettiBurst /> : null}
            </div>
          )}
          {mode === "3d" ? null : loop ? <CycleView steps={steps} focus={focus} /> : <ProcessStepsView steps={steps} focus={focus} />}
          {mode !== "3d" && hasQuiz ? <DioramaQuiz hidden={false} locked={streaming} question={question} options={cards} picked={picked} onPick={pick} /> : null}
          {mode !== "3d" && solved ? <ConfettiBurst /> : null}
        </div>
      </Panel>
    );
  },
});
